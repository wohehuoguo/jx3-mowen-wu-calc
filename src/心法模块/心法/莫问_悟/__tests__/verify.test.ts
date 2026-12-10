import 获取当前数据, { 初始化心法数据 } from '@/数据/数据工具/获取当前数据'
import { 附魔列表 } from '@/数据/附魔'
import useCycle from '@/hooks/use-cycle'
import 根据装备信息获取基础属性 from '@/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性'
import { 获取角色需要展示的面板数据 } from '@/功能模块/基础设置/面板信息/工具'
import { 执行秒伤计算 } from '@/计算模块/执行秒伤计算'
import { 自身属性系数 } from '@/数据/常量'
import 默认配装 from '../默认数据/配装'

describe('莫问_悟 苍生铸世 50级计算器端到端验证', () => {
  beforeAll(async () => {
    await 初始化心法数据('莫问_悟', false)
  })

  const buildState = (装备信息: any, delay = 1) => ({
    data: {
      装备信息,
      当前输出计算目标名称: '54级木桩',
      当前计算循环名称: '武学助手_紫武_5分钟',
      当前奇穴信息: ['风雅·悟', '古调·悟', '影杀·悟', '高山流水·悟'],
      当前秘籍信息: {},
      增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
      增益启用: false,
      自定义循环列表: [],
      网络延迟: delay,
      特殊配置: {},
      团队增益轴: {},
    },
  })

  test('1. 用户20730装分配装面板精确复现与54级木桩5分钟~3.5W DPS校验', () => {
    const 装备信息 = 根据装备信息获取基础属性(默认配装 as any)
    const 面板 = 获取角色需要展示的面板数据({
      装备信息,
      当前奇穴信息: ['风雅·悟', '古调·悟', '影杀·悟', '高山流水·悟'],
      增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
      增益启用: false,
      显示增益后面板: false,
    })

    const 会心率 = (面板.会心等级 / 自身属性系数.会心) * 100
    const 会效率 = 175 + (面板.会心效果等级 / 自身属性系数.会效) * 100
    const 破防率 = (面板.破防等级 / 自身属性系数.破防) * 100
    const 无双率 = (面板.无双等级 / 自身属性系数.无双) * 100
    const 加速率 = (面板.加速等级 / 自身属性系数.急速) * 100

    console.log('=== 面板校验 ===', {
      装分: 装备信息.装备基础属性.装分,
      气血: 面板.基础气血上限 + 面板.体质 * 10,
      根骨: 面板.根骨,
      面板攻击: 面板.面板攻击,
      会心率: `${会心率.toFixed(2)}%`,
      会效率: `${会效率.toFixed(2)}%`,
      破防率: `${破防率.toFixed(2)}%`,
      无双率: `${无双率.toFixed(2)}%`,
      加速等级: 面板.加速等级,
      加速率: `${加速率.toFixed(2)}%`,
    })

    expect(面板.根骨).toBe(2775)
    expect(面板.面板攻击).toBe(8674)
    expect(Number(会心率.toFixed(2))).toBeCloseTo(33.29, 1)
    expect(Number(会效率.toFixed(2))).toBeCloseTo(180.22, 1)
    expect(Number(破防率.toFixed(2))).toBeCloseTo(18.1, 1)
    expect(Number(无双率.toFixed(2))).toBeCloseTo(75.69, 1)
    expect(Number(加速率.toFixed(2))).toBeCloseTo(4.62, 1)

    const res0 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(装备信息, 0),
    )
    const res1 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(装备信息, 1),
    )
    const res2 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(装备信息, 2),
    )

    console.log('=== 54级木桩 5分钟 武学助手 DPS ===', {
      理论0延迟: res0.秒伤,
      低延迟1帧: res1.秒伤,
      中延迟2帧: res2.秒伤,
    })

    const breakdown = res1.计算结果技能列表
      .map((s) => ({
        技能: s.统计名称 || s.技能名称,
        次数: s.技能数量,
        总伤: Math.round(s.技能总输出),
        占比: `${((s.技能总输出 / res1.总伤) * 100).toFixed(2)}%`,
      }))
      .sort((a, b) => b.总伤 - a.总伤)
    console.log('=== 技能占比拆解（低延迟1帧）===', breakdown)

    // 验证 54级木桩 5分钟武学助手 DPS 在 3.5W~3.85W 区间（JCL校准官方系数+58%非侠后，2帧延迟 36604、1帧 37670）
    expect(res1.秒伤).toBeGreaterThanOrEqual(34000)
    expect(res1.秒伤).toBeLessThanOrEqual(38500)
    expect(res2.秒伤).toBeGreaterThanOrEqual(34000)
    expect(res2.秒伤).toBeLessThanOrEqual(37500)
  })

  test('2. 全部14档加速阈值（含336/1047/1876）三套循环选档校验与DPS校验', () => {
    const 装备信息 = 根据装备信息获取基础属性(默认配装 as any)
    const expectedRanges: Array<[number, number]> = [
      [0, 10],
      [10, 218],
      [218, 336],
      [336, 445],
      [445, 682],
      [682, 928],
      [928, 1047],
      [1047, 1185],
      [1185, 1452],
      [1452, 1728],
      [1728, 1876],
      [1876, 2024],
      [2024, 2340],
      [2340, 99999],
    ]
    const cycleNames = ['武学助手_紫武_5分钟', '武学助手_紫武_3分钟', '武学助手_橙武_3分钟']

    for (const cycleName of cycleNames) {
      for (const [min, max] of expectedRanges) {
        const probeEquip = {
          ...装备信息,
          装备基础属性: {
            ...装备信息.装备基础属性,
            加速等级: min,
          },
        }
        const { 计算循环详情 } = useCycle({
          使用内存数据: false,
          覆盖数据: {
            装备信息: probeEquip,
            当前计算循环名称: cycleName,
            网络延迟: 1,
          },
        })
        expect(计算循环详情?.循环加速值范围).toEqual([min, max])
      }
      // 显式校验 336/1047/1876 边界前后不会误落入上一档
      for (const [prevMin, boundary, nextMax] of [
        [218, 336, 445],
        [928, 1047, 1185],
        [1728, 1876, 2024],
      ]) {
        const below = useCycle({
          使用内存数据: false,
          覆盖数据: {
            装备信息: {
              ...装备信息,
              装备基础属性: { ...装备信息.装备基础属性, 加速等级: boundary - 1 },
            },
            当前计算循环名称: cycleName,
            网络延迟: 1,
          },
        })
        const at = useCycle({
          使用内存数据: false,
          覆盖数据: {
            装备信息: {
              ...装备信息,
              装备基础属性: { ...装备信息.装备基础属性, 加速等级: boundary },
            },
            当前计算循环名称: cycleName,
            网络延迟: 1,
          },
        })
        expect(below.计算循环详情?.循环加速值范围).toEqual([prevMin, boundary])
        expect(at.计算循环详情?.循环加速值范围).toEqual([boundary, nextMax])
      }
    }

    const tiers = expectedRanges.map(([min]) => min)
    const results: Array<{ haste: number; dps: number }> = []

    for (const h of tiers) {
      const updated = {
        ...装备信息,
        装备基础属性: {
          ...装备信息.装备基础属性,
          加速等级: h,
        },
      }
      const r = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: false }, () =>
        buildState(updated, 1),
      )
      results.push({ haste: h, dps: r.秒伤 })
    }

    console.log('=== 14档加速收益校验（54级木桩 5分钟 低延迟1帧）===', results)

    for (let i = 1; i < results.length; i++) {
      expect(results[i].dps).toBeGreaterThanOrEqual(results[i - 1].dps)
    }
    expect(results[results.length - 1].dps).toBeGreaterThan(results[0].dps)
  })

  test('3. 24249装分1段加速（含悬空叶+枯松绝壁+全英雄大附魔）54级木桩回归校验', () => {
    const baseEquip = 根据装备信息获取基础属性(默认配装 as any)
    const build2Equip = {
      ...baseEquip,
      装备基础属性: {
        ...baseEquip.装备基础属性,
        根骨: 1840,
        基础攻击: 10034 - Math.floor((1840 * 737) / 1024) - Math.floor(17 * 0.19) - 90,
        会心等级:
          Math.round(0.4186 * 自身属性系数.会心) -
          Math.floor(1840 * 0.25) -
          Math.floor((1840 * 31) / 1024),
        会心效果等级: Math.round((1.7945 - 1.75) * 自身属性系数.会效),
        破防等级: Math.round(0.2533 * 自身属性系数.破防) - 90 - Math.floor(17 * 0.06),
        无双等级: Math.round(0.8507 * 自身属性系数.无双),
        加速等级: 90,
      },
      装备增益: {
        大附魔_伤帽: 2,
        大附魔_伤衣: 2,
        大附魔_伤腰: 2,
        大附魔_伤腕: 2,
        大附魔_伤鞋: 2,
        特效_40791: 4,
        风特效腰坠: 36,
      },
    }
    const r0 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(build2Equip, 0),
    )
    const r1 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(build2Equip, 1),
    )
    const r2 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(build2Equip, 2),
    )
    console.log('=== 24249装分 1段加速 54级木桩 5分钟 ===', {
      理论0延迟: r0.秒伤,
      低延迟1帧: r1.秒伤,
      中延迟2帧: r2.秒伤,
    })
    expect(r1.秒伤).toBeGreaterThan(48000)
  })

  test('4. 悬空叶(特效_40791)判定应计入心法主属性额外会心，破防3252<会心3283时不误翻边', () => {
    const baseEquip = 根据装备信息获取基础属性(默认配装 as any)
    // 复现用户面板：根骨 1660，最终展示会心 3283（含心法额外会心 50 点），破防 3234(+72) vs 3252(+90)
    // 修复前：判定时漏掉 50 点心法额外会心（按 3233 算），导致破防+90(3252) 误判 >3233 而比 破防+72(3234) 低
    const buildNearBoundary = (overcomeVal: number) => ({
      ...baseEquip,
      装备基础属性: {
        ...baseEquip.装备基础属性,
        根骨: 1660,
        基础攻击: 8600,
        会心等级: 3283 - Math.floor(1660 * 0.25) - Math.floor((1660 * 31) / 1024),
        会心效果等级: 200,
        破防等级: overcomeVal,
        无双等级: 6400,
        加速等级: 90,
      },
      装备增益: {
        大附魔_伤衣: 2,
        大附魔_伤腰: 2,
        大附魔_伤腕: 2,
        大附魔_伤鞋: 2,
        特效_40791: 4,
      },
    })
    const dps72 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: false }, () =>
      buildState(buildNearBoundary(3234), 1),
    ).秒伤
    const dps90 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: false }, () =>
      buildState(buildNearBoundary(3252), 1),
    ).秒伤
    expect(dps90).toBeGreaterThan(dps72)
  })

  test('5. 真实JCL(桑亭叙暮 23207装分 464速 300s=46867 DPS) 逐技能占比与总伤回归校验', () => {
    const 数据 = 获取当前数据()
    const byPos = (p: string) => (数据.装备数据 as any)[p] || []
    const enc = (p: string, s: string) =>
      附魔列表.find((e: any) => (e.附魔支持部位 || []).includes(p) && e.附魔效果简写 === s)?.id
    const findItem = (pos: string, name: string, lv: number) =>
      byPos(pos).find((x: any) => x.装备名称 === name && x.装备品级 === lv)

    const eqSang = 根据装备信息获取基础属性({
      装备列表: (
        [
          ['帽子', byPos('帽子').find((x: any) => x.id === 114855), enc('帽子', '攻击+72'), 6],
          ['衣服', byPos('衣服').find((x: any) => x.id === 112354), undefined, 6],
          ['腰带', byPos('腰带').find((x: any) => x.id === 112258), enc('腰带', '体质+36'), 6],
          ['护腕', findItem('护腕', '清尘雨', 1280), enc('护腕', '无双+90'), 6],
          ['下装', findItem('下装', '冥关孤渡·绝骨下裳', 1110), enc('下装', '根骨+72'), 6],
          ['鞋子', byPos('鞋子').find((x: any) => x.id === 114861), enc('鞋子', '攻击+72'), 6],
          ['项链', byPos('项链').find((x: any) => x.id === 51481), undefined, 6],
          ['腰坠', byPos('腰坠').find((x: any) => x.id === 51365), enc('腰坠', '体质+72'), 8],
          ['戒指', findItem('戒指', '烟笼春', 1280), enc('戒指', '攻击+72'), 6],
          ['戒指', findItem('戒指', '贯昴指环', 1200), enc('戒指', '攻击+72'), 6],
          ['暗器', byPos('暗器').find((x: any) => x.id === 48009), enc('暗器', '根骨+90'), 6],
          ['武器', findItem('武器', '执舆琴', 1110), undefined, 6],
        ] as Array<[string, any, number | undefined, number]>
      ).map(([pos, item, e, ref], i) => ({
        id: item.id,
        装备部位: pos,
        装备部位索引: `_${i + 1}`,
        当前精炼等级: ref,
        镶嵌孔数组: (item.镶嵌孔数组 || []).map((h: any) => ({
          镶嵌类型: h.镶嵌类型,
          镶嵌宝石等级: 7,
        })),
        附魔: e,
      })),
      五彩石: '彩·星见·灭气·激流(伍)',
      装备增益: { 大附魔_伤帽: 2, 大附魔_伤腰: 2, 大附魔_伤腕: 2 },
    } as any)

    // 内置武学助手 2 帧固有轮询后，默认低延迟(1帧)直接对齐实测 300s JCL (46867 DPS)
    const res1 = 执行秒伤计算({ 是否郭氏计算: true, 计算技能详情: true }, () =>
      buildState(eqSang, 1),
    )
    expect(res1.秒伤).toBeGreaterThanOrEqual(46500)
    expect(res1.秒伤).toBeLessThanOrEqual(49000)

    const pctOf = (name: string) => {
      const hit = res1.计算结果技能列表.find((s) => (s.统计名称 || s.技能名称) === name)
      return hit ? (hit.技能总输出 / res1.总伤) * 100 : 0
    }
    // 实测 JCL 占比：徵·悟 31.6%、商(DOT) 16.4%、宫·影 12.0%、清绝影歌·悟 1.7%
    expect(pctOf('徵·悟')).toBeCloseTo(31.6, 0)
    expect(pctOf('商·悟(DOT)')).toBeCloseTo(16.4, 0)
    expect(pctOf('宫·影')).toBeCloseTo(12.0, 0)
    expect(pctOf('清绝影歌·悟')).toBeCloseTo(1.7, 0)
  })
})
