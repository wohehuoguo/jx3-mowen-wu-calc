/**
 * 苍生铸世（50级）莫问·悟 16帧/秒 武学助手循环模拟器
 * 自动生成多档加速（全部 11 个核心加速阈值区间）× 5 档延迟的标准循环 JSON。
 */
import fs from 'node:fs'
import path from 'node:path'

const FPS = 16
const LEVEL = 50
const HASTE_COEF = 10.21 * (33 * LEVEL - 660) // 10107.9

const actualFrames = (baseFrames, hasteVal) => {
  const hastePct = Math.min(256, Math.floor((1024 * hasteVal) / HASTE_COEF))
  return Math.floor((1024 * baseFrames) / (hastePct + 1024))
}

const channelTickDistribution = (totalFrames, tickFrames, hasteVal) => {
  const af = actualFrames(totalFrames, hasteVal)
  const count = Math.floor(totalFrames / tickFrames)
  const base = Math.floor(af / count)
  const rem = af - base * count
  return Array.from({ length: count }, (_, i) => (i < rem ? base + 1 : base))
}

// 11 个完整覆盖 1s GCD / 徵·悟(3s6跳) / 不愧君·悟(1.5s) / 商DOT(2s) 的核心加速区间
const HASTE_RANGES = [
  { level: 0, range: [0, 10], sample: 0 },
  { level: 1, range: [10, 218], sample: 10 },
  { level: 2, range: [218, 445], sample: 218 },
  { level: 3, range: [445, 682], sample: 445 },
  { level: 4, range: [682, 928], sample: 682 },
  { level: 5, range: [928, 1185], sample: 928 },
  { level: 6, range: [1185, 1452], sample: 1185 },
  { level: 7, range: [1452, 1728], sample: 1452 },
  { level: 8, range: [1728, 2024], sample: 1728 },
  { level: 9, range: [2024, 2340], sample: 2024 },
  { level: 10, range: [2340, 99999], sample: 2340 },
]

// 团队增益轴（与 src/工具函数/init/默认数据.ts 保持一致）
const getRaidSnapshotBuffs = (frame) => {
  const buffs = []
  // 号令三军：0~30s 一鼓，30~60s 二鼓（一次性）
  if (frame < 30 * FPS) {
    buffs.push('号令三军_快照_一鼓')
  } else if (frame < 60 * FPS) {
    buffs.push('号令三军_快照_二鼓')
  }
  // 仙王蛊鼎：120s 间隔，持续 30s
  if (frame % (120 * FPS) < 30 * FPS) {
    buffs.push('仙王蛊鼎_快照')
  }
  // 寒啸千军：30s 间隔，持续 15s
  if (frame % (30 * FPS) < 15 * FPS) {
    buffs.push('寒啸千军_快照')
  }
  // 朝圣：120s 间隔，持续 8s
  if (frame % (120 * FPS) < 8 * FPS) {
    buffs.push('朝圣_快照')
  }
  // 圣浴明心：180s 间隔，持续 8s
  if (frame % (180 * FPS) < 8 * FPS) {
    buffs.push('圣浴明心_快照')
  }
  // 飘黄：50s 间隔，持续 30s
  if (frame % (50 * FPS) < 30 * FPS) {
    buffs.push('飘黄_快照')
  }
  return buffs
}

/**
 * 模拟一次莫问·悟武学助手木桩循环
 * @param {number} hasteVal 加速等级
 * @param {number} delayFrames 网络延迟帧数 (0~4)
 * @param {number} durationSec 模拟时长（秒）
 * @param {boolean} isCW 是否大橙武模拟
 */
function simulateMowenWu(hasteVal, delayFrames, durationSec = 300, isCW = false) {
  const T = durationSec * FPS
  const gcdF = actualFrames(16, hasteVal)
  const zhiDist = channelTickDistribution(48, 8, hasteVal)
  const bkjCast = actualFrames(24, hasteVal)
  const shangInt = actualFrames(32, hasteVal)

  let t = 0
  const cd = { 高山: 0, 商: 0, 清绝: 0, 不愧君: 0 }
  let shuyingCharges = 2
  let shuyingRechargeStart = null

  // 陌辰CR 推荐起手：商 -> 清绝 -> 疏影 -> 不愧君 -> 高山 -> 进入武学助手
  const opener = ['商', '清绝', '疏影', '不愧君', '高山']
  let openerIdx = 0

  let shadows = [] // 到期帧数组（每个存在 20s = 320帧，上限 5 个）
  let gaoshanEnd = 0 // 高山流水 Buff 结束帧（持续 25s = 400帧）
  let raoliangStackEnd = 0 // 71653 高山流水前 5s（80帧）可叠绕梁窗口
  let raoliangBaseEnd = 0 // 71093 绕梁 1层（5s = 80帧）
  let raoliangGsEnd = 0 // 71654 高山流水·绕梁（5s = 80帧）
  let raoliangGsStacks = 0
  let zhiFullDone = false // 徵·悟秘章：完整运功强化后续徵

  // 大橙武特效（每 ~32s 触发一次 6s 爆发窗：通用增伤+15%）
  let cwNextReady = 4 * FPS
  let cwEnd = 0

  // 商·悟 DOT (71069 Lv2: 秘章 11 跳，可叠 2 层)
  let shangStacks = 0
  let shangTicksLeft = 0
  let shangNextTick = null

  // 技能统计 Map: skillName -> Map(buffKey -> count)
  const skillBuckets = new Map()
  const recordHit = (skillName, buffs, count = 1) => {
    if (!skillBuckets.has(skillName)) {
      skillBuckets.set(skillName, new Map())
    }
    const key = buffs.filter(Boolean).join(',')
    const m = skillBuckets.get(skillName)
    m.set(key, (m.get(key) || 0) + count)
  }

  const activeShadows = (now) => {
    shadows = shadows.filter((endF) => endF > now)
    return Math.min(shadows.length, 5)
  }

  const addShadows = (now, n) => {
    shadows = shadows.filter((endF) => endF > now)
    for (let i = 0; i < n; i++) {
      shadows.push(now + 320)
    }
    if (shadows.length > 5) {
      shadows = shadows.slice(shadows.length - 5)
    }
  }

  const getPlayerBuffs = (now, { isZhi = false, isShadow = false } = {}) => {
    const buffs = []
    if (!isShadow) {
      const sc = activeShadows(now)
      if (sc > 0) {
        buffs.push(`影杀_${sc}层`)
      }
      if (now < raoliangGsEnd && raoliangGsStacks > 0) {
        const clamped = Math.min(3, raoliangGsStacks)
        buffs.push(clamped === 1 ? '绕梁' : `高山流水绕梁_${clamped}层`)
      } else if (now < raoliangBaseEnd) {
        buffs.push('绕梁')
      }
      if (isZhi && zhiFullDone) {
        buffs.push('徵秘章增伤')
      }
      if (isCW && now < cwEnd) {
        buffs.push('大橙武特效')
      }
    }
    buffs.push(...getRaidSnapshotBuffs(now))
    return buffs
  }

  const checkCWProc = (now) => {
    if (isCW && now >= cwNextReady) {
      cwEnd = now + 6 * FPS
      cwNextReady = now + 32 * FPS
    }
  }

  const onQinCast = (now) => {
    if (now < raoliangStackEnd) {
      const base = now < raoliangGsEnd ? raoliangGsStacks : now < raoliangBaseEnd ? 1 : 0
      raoliangGsStacks = Math.min(9, base + 1)
      raoliangGsEnd = now + 80
    } else {
      raoliangBaseEnd = now + 80
    }
  }

  const triggerGaoshanExtra = (now) => {
    if (now < gaoshanEnd) {
      checkCWProc(now)
      recordHit('高山流水·额外', getPlayerBuffs(now))
    }
  }

  // 影子攻击周期：1.5s (24帧)
  let shadowNextAtk = 24
  const advanceEvents = (toT) => {
    // 商·悟 DOT 跳数推进
    while (shangNextTick !== null && shangNextTick <= toT && shangNextTick <= T) {
      const now = shangNextTick
      const buffs = getPlayerBuffs(now)
      recordHit('商·悟(DOT)', buffs, shangStacks)
      shangTicksLeft -= 1
      if (shangTicksLeft > 0) {
        shangNextTick += shangInt
      } else {
        shangNextTick = null
        shangStacks = 0
      }
    }
    // 宫·影（影子攻击）推进
    while (shadowNextAtk <= toT && shadowNextAtk <= T) {
      const sc = activeShadows(shadowNextAtk)
      if (sc > 0) {
        recordHit('宫·影', getPlayerBuffs(shadowNextAtk, { isShadow: true }), sc)
      }
      shadowNextAtk += 24
    }
  }

  while (t < T) {
    // 更新疏影横斜充能
    if (shuyingCharges < 2 && shuyingRechargeStart !== null) {
      while (shuyingCharges < 2 && t >= shuyingRechargeStart + 320) {
        shuyingCharges += 1
        shuyingRechargeStart = shuyingCharges < 2 ? shuyingRechargeStart + 320 : null
      }
    }

    let sk
    if (openerIdx < opener.length) {
      sk = opener[openerIdx++]
    } else if (t >= cd.高山) {
      sk = '高山'
    } else if (t >= cd.商) {
      sk = '商'
    } else if (t >= cd.清绝) {
      sk = '清绝'
    } else if (shuyingCharges > 0) {
      sk = '疏影'
    } else if (t >= cd.不愧君) {
      sk = '不愧君'
    } else {
      sk = '徵'
    }

    if (sk === '高山') {
      cd.高山 = t + 960 // 60s
      gaoshanEnd = t + 400 // 25s
      raoliangStackEnd = t + 80 // 前 5s
      onQinCast(t)
      checkCWProc(t)
      recordHit('高山流水·悟', getPlayerBuffs(t))
      const nt = t + gcdF + delayFrames
      advanceEvents(nt)
      t = nt
    } else if (sk === '商') {
      cd.商 = t + 160 // 10s
      onQinCast(t)
      checkCWProc(t)
      recordHit('商·悟', getPlayerBuffs(t))
      triggerGaoshanExtra(t)
      shangStacks = Math.min(2, shangStacks + 1)
      shangTicksLeft = 11
      if (shangNextTick === null) {
        shangNextTick = t + shangInt
      }
      const nt = t + gcdF + delayFrames
      advanceEvents(nt)
      t = nt
    } else if (sk === '清绝') {
      cd.清绝 = t + 160 // 10s
      addShadows(t, 2) // 秘章产 2 影子
      checkCWProc(t)
      recordHit('清绝影歌·悟', getPlayerBuffs(t))
      const nt = t + gcdF + delayFrames
      advanceEvents(nt)
      t = nt
    } else if (sk === '疏影') {
      if (shuyingCharges === 2) {
        shuyingRechargeStart = t
      }
      shuyingCharges -= 1
      addShadows(t, 2) // 秘章产 2 影子
      const nt = t + gcdF + delayFrames
      advanceEvents(nt)
      t = nt
    } else if (sk === '不愧君') {
      cd.不愧君 = t + 240 // 15s
      const hitT = t + bkjCast
      advanceEvents(hitT)
      if (hitT <= T) {
        addShadows(hitT, 1) // 绝篇产 1 影子
        checkCWProc(hitT)
        recordHit('不愧君·悟', getPlayerBuffs(hitT))
      }
      const nt = hitT + delayFrames
      advanceEvents(nt)
      t = nt
    } else if (sk === '徵') {
      onQinCast(t)
      let cur = t
      let completed = true
      for (const df of zhiDist) {
        const nxt = cur + df
        advanceEvents(nxt)
        cur = nxt
        if (cur > T) {
          completed = false
          break
        }
        checkCWProc(cur)
        recordHit('徵·悟', getPlayerBuffs(cur, { isZhi: true }))
        triggerGaoshanExtra(cur)
      }
      if (completed) {
        zhiFullDone = true
      }
      const nt = cur + delayFrames
      advanceEvents(nt)
      t = nt
    }
  }

  const 技能详情 = []
  for (const [skillName, bucket] of skillBuckets.entries()) {
    let totalCount = 0
    const 技能增益列表 = []
    for (const [buffKey, cnt] of bucket.entries()) {
      totalCount += cnt
      if (buffKey) {
        技能增益列表.push({
          增益名称: buffKey,
          增益技能数: cnt,
        })
      }
    }
    技能详情.push({
      伤害层数: 1,
      技能名称: skillName,
      技能增益列表,
      技能数量: totalCount,
      技能等级: 1,
    })
  }

  return {
    战斗时间: Number((Math.min(t, T) / FPS).toFixed(4)),
    技能详情,
  }
}

function buildCycleJson({ name, title, tag, note, durationSec, isCW }) {
  const 循环详情 = []
  for (const h of HASTE_RANGES) {
    for (const delay of [0, 1, 2, 3, 4]) {
      const res = simulateMowenWu(h.sample, delay, durationSec, isCW)
      循环详情.push({
        循环加速等级: h.level,
        循环加速值范围: h.range,
        循环延迟要求: delay,
        战斗时间: res.战斗时间,
        技能详情: res.技能详情,
      })
    }
  }

  return {
    备注: note,
    标记: tag,
    标题: title,
    额外配置信息: {},
    类型: '默认',
    名称: name,
    奇穴: ['风雅·悟', '古调·悟', '影杀·悟', '高山流水·悟'],
    起手Buff配置: {},
    强制加速要求: true,
    提供者: '16帧武学助手模拟',
    循环详情,
  }
}

const outDir = path.resolve('src/心法模块/心法/莫问_悟/计算循环')
fs.mkdirSync(outDir, { recursive: true })

const files = [
  {
    file: '武学助手_紫武_5分钟.json',
    cfg: {
      name: '武学助手_紫武_5分钟',
      title: '武学助手_紫武_5分钟',
      tag: '紫武',
      note: '苍生铸世50级莫问·悟武学助手5分钟模拟（起手商→清绝→疏影→不愧君→高山后开助手），内置全部11档加速阈值（0/10/218/445/682/928/1185/1452/1728/2024/2340）×5档延迟，支持清晰对比加速收益。',
      durationSec: 300,
      isCW: false,
    },
  },
  {
    file: '武学助手_紫武_3分钟.json',
    cfg: {
      name: '武学助手_紫武_3分钟',
      title: '武学助手_紫武_3分钟',
      tag: '紫武',
      note: '苍生铸世50级莫问·悟武学助手3分钟标准木桩/副本爆发轴模拟，支持全部11档加速阈值×5档延迟。',
      durationSec: 180,
      isCW: false,
    },
  },
  {
    file: '武学助手_橙武_3分钟.json',
    cfg: {
      name: '武学助手_橙武_3分钟',
      title: '武学助手_橙武_3分钟',
      tag: '橙武',
      note: '苍生铸世50级莫问·悟大橙武武学助手3分钟模拟（含大橙武特效触发覆盖），支持全部11档加速阈值×5档延迟。',
      durationSec: 180,
      isCW: true,
    },
  },
]

for (const { file, cfg } of files) {
  const data = buildCycleJson(cfg)
  const target = path.join(outDir, file)
  fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf-8')
  console.log(`Generated ${file}: ${data.循环详情.length} slices`)
}
