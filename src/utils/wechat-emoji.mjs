// 微信经典表情（105 个），图标资源在 public/wechat-emoji/Expression_<id>@2x.png。
const NAMES = [
  '微笑', '撇嘴', '色', '发呆', '得意', '流泪', '害羞', '闭嘴', '睡', '大哭',
  '尴尬', '发怒', '调皮', '呲牙', '惊讶', '难过', '酷', '冷汗', '抓狂', '吐',
  '偷笑', '可爱', '白眼', '傲慢', '饥饿', '困', '惊恐', '流汗', '憨笑', '悠闲',
  '奋斗', '咒骂', '疑问', '嘘', '晕', '折磨', '衰', '骷髅', '敲打', '再见',
  '擦汗', '抠鼻', '鼓掌', '糗大了', '坏笑', '左哼哼', '右哼哼', '哈欠', '鄙视', '委屈',
  '快哭了', '阴险', '亲亲', '吓', '可怜', '菜刀', '西瓜', '啤酒', '篮球', '乒乓',
  '咖啡', '饭', '猪头', '玫瑰', '凋谢', '嘴唇', '爱心', '心碎', '蛋糕', '闪电',
  '炸弹', '刀', '足球', '瓢虫', '便便', '月亮', '太阳', '礼物', '拥抱', '强',
  '弱', '握手', '胜利', '抱拳', '勾引', '拳头', '差劲', '爱你', 'NO', 'OK',
  '爱情', '飞吻', '跳跳', '发抖', '怄火', '转圈', '磕头', '回头', '跳绳', '投降',
  '激动', '乱舞', '献吻', '左太极', '右太极'
]

const OBJECT_RANGE = [56, 78]

function groupOf(id) {
  return id >= OBJECT_RANGE[0] && id <= OBJECT_RANGE[1] ? 'objects' : 'faces'
}

export const WECHAT_EMOJI = NAMES.map((name, index) => {
  const id = index + 1
  return { id, name, group: groupOf(id), value: `wechat:${id}` }
})

export const WECHAT_EMOJI_GROUPS = [
  { id: 'faces', name: '笑脸与人物', items: WECHAT_EMOJI.filter(item => item.group === 'faces') },
  { id: 'objects', name: '物件与自然', items: WECHAT_EMOJI.filter(item => item.group === 'objects') }
]

const byId = new Map(WECHAT_EMOJI.map(item => [item.id, item]))

export function wechatEmojiById(id) {
  return byId.get(Number(id)) || null
}

export function parseWechatEmoji(value) {
  const match = /^wechat:(\d+)$/.exec(String(value || '').trim())
  if (!match) return null
  const id = Number(match[1])
  return byId.has(id) ? id : null
}

export function wechatEmojiValue(id) {
  return byId.has(Number(id)) ? `wechat:${Number(id)}` : ''
}

export function wechatEmojiSrc(id) {
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/'
  return new URL(`wechat-emoji/Expression_${Number(id)}@2x.png`, base).href
}

export function wechatEmojiName(value) {
  const id = parseWechatEmoji(value)
  return id ? byId.get(id).name : ''
}
