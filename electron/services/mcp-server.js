const { Server } = require('@modelcontextprotocol/sdk/server/index.js')
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js')
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  InitializeRequestSchema
} = require('@modelcontextprotocol/sdk/types.js')
const { z } = require('zod')
const fs = require('fs')
const path = require('path')
const { DatabaseService } = require('./database-service')
const { grantBalatroReward } = require('./balatro-reward.cjs')
const FIN_ACCOUNT_TYPE_LABELS = {
  bank: '银行卡', payment: '支付账户', invest: '投资', cash: '现金', credit: '信用卡', other: '其他',
  fixed: '固定资产', loan: '贷款负债'
}
const FIN_TX_TYPE_LABELS = { expense: '支出', income: '收入', transfer: '转账' }
const INVEST_TRADE_TYPE_LABELS = {
  buy: '买入', sell: '卖出', dividend: '分红', fee: '手续费', transfer_in: '转入', transfer_out: '转出'
}
const ACCOUNT_DOC_MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.ofx': 'application/x-ofx',
  '.qfx': 'application/x-qfx',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.zip': 'application/zip'
}
const mimeForAccountDocument = filePath => ACCOUNT_DOC_MIME_BY_EXT[path.extname(String(filePath || '')).toLowerCase()] || 'application/octet-stream'

// §19 Balatro 金币：MCP 路径（绕过渲染进程挂接点）的生产力事件在此补发奖励。
// 静默兜底：发放失败绝不打断工具响应；发放成功在回复末尾附金币提示，方便业主感知。
function withBalatroReward(dbService, source, opts, message) {
  try {
    const r = grantBalatroReward(dbService, source, opts)
    if (r && r.gold > 0) return `${message}（🪙 +${r.gold} 金币）`
  } catch { /* 静默 */ }
  return message
}

class McpServerService {
  constructor(dbService) {
    this.dbService = dbService
    this.server = new Server(
      {
        name: 'bongmaster',
        version: '1.0.0'
      },
      {
        capabilities: { tools: {} }
      }
    )
    this.setupHandlers()
  }

  setupHandlers() {
    // 注册 initialize 处理
    this.server.setRequestHandler(InitializeRequestSchema, async (request) => {
      return {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: {
          name: 'bongmaster',
          version: '1.0.0'
        }
      }
    })

    // 注册 list_tools 处理
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return { tools: this.getTools() }
    })

    // 注册 call_tool 处理
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const result = await this.executeTool(request.params.name, request.params.arguments)
        return {
          content: [
            {
              type: 'text',
              text: typeof result === 'string' ? result : JSON.stringify(result, null, 2)
            }
          ]
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `错误: ${error.message}`
            }
          ],
          isError: true
        }
      }
    })
  }

  getTools() {
    return [
      {
        name: 'list_projects',
        description: '获取所有项目列表',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'get_project',
        description: '获取项目详情，包括项目信息和任务列表',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            }
          },
          required: ['project_id']
        }
      },
      {
        name: 'create_project',
        description: '创建一个新项目',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: '项目名称'
            },
            description: {
              type: 'string',
              description: '项目描述'
            },
            status: {
              type: 'string',
              enum: ['未开始', '进行中', '已暂停', '已完成'],
              description: '项目状态，默认为"未开始"'
            },
            priority: {
              type: 'string',
              enum: ['低', '中', '高'],
              description: '优先级，默认为"中"'
            }
          },
          required: ['name']
        }
      },
      {
        name: 'update_project',
        description: '更新项目信息，包括名称、描述、状态、优先级、项目概况、项目进展等',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            },
            name: {
              type: 'string',
              description: '项目名称'
            },
            description: {
              type: 'string',
              description: '项目描述'
            },
            status: {
              type: 'string',
              enum: ['未开始', '进行中', '已暂停', '已完成'],
              description: '项目状态'
            },
            priority: {
              type: 'string',
              enum: ['低', '中', '高'],
              description: '优先级'
            },
            overview: {
              type: 'string',
              description: '项目概况'
            },
            progress: {
              type: 'string',
              description: '项目进展'
            }
          },
          required: ['project_id']
        }
      },
      {
        name: 'delete_project',
        description: '删除一个项目及其所有任务和附件',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            }
          },
          required: ['project_id']
        }
      },
      {
        name: 'list_tasks',
        description: '获取指定项目的所有任务',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            }
          },
          required: ['project_id']
        }
      },
      {
        name: 'get_task',
        description: '获取单个任务详情',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '任务ID'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'create_task',
        description: '为指定项目创建一个任务',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            },
            name: {
              type: 'string',
              description: '任务名称'
            },
            status: {
              type: 'string',
              enum: ['待办', '进行中', '已完成'],
              description: '任务状态，默认为"待办"'
            },
            priority: {
              type: 'string',
              enum: ['低', '中', '高'],
              description: '优先级，默认为"中"'
            },
            due_date: {
              type: 'string',
              description: '截止日期，格式YYYY-MM-DD'
            },
            assignee: {
              type: 'string',
              description: '负责人姓名'
            },
            description: {
              type: 'string',
              description: '任务描述或上下文'
            },
            tags: {
              type: 'string',
              description: '标签，多个用逗号分隔'
            }
          },
          required: ['project_id', 'name']
        }
      },
      {
        name: 'update_task',
        description: '更新任务信息，包括名称、状态、优先级、截止日期、负责人、描述、标签等',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '任务ID'
            },
            name: {
              type: 'string',
              description: '任务名称'
            },
            status: {
              type: 'string',
              enum: ['待办', '进行中', '已完成'],
              description: '任务状态'
            },
            priority: {
              type: 'string',
              enum: ['低', '中', '高'],
              description: '优先级'
            },
            due_date: {
              type: 'string',
              description: '截止日期，格式YYYY-MM-DD'
            },
            assignee: {
              type: 'string',
              description: '负责人姓名'
            },
            description: {
              type: 'string',
              description: '任务描述或上下文'
            },
            tags: {
              type: 'string',
              description: '标签，多个用逗号分隔'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'delete_task',
        description: '删除一个任务',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '任务ID'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'get_daily_tasks',
        description: '获取指定日期的所有每日任务，包含优先级、标签、关联项目、置顶、完成状态、子任务进度',
        inputSchema: {
          type: 'object',
          properties: {
            date: {
              type: 'string',
              description: '日期，格式YYYY-MM-DD，默认为今天'
            }
          },
          required: []
        }
      },
      {
        name: 'create_daily_task',
        description: '创建一个新的每日任务',
        inputSchema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: '任务标题'
            },
            date: {
              type: 'string',
              description: '任务日期，格式YYYY-MM-DD，默认为今天'
            },
            priority: {
              type: 'string',
              enum: ['高', '中', '低'],
              description: '优先级，默认为中'
            },
            tags: {
              type: 'string',
              description: '标签，多个用逗号分隔（旧字段，保留兼容）'
            },
            project_id: {
              type: ['number', 'null'],
              description: '关联项目ID，只能关联未开始/进行中的项目；不填则不关联'
            },
            notes: {
              type: 'string',
              description: '备注'
            },
            is_pinned: {
              type: 'boolean',
              description: '是否置顶'
            }
          },
          required: ['title']
        }
      },
      {
        name: 'update_daily_task',
        description: '更新每日任务，支持标题、日期、优先级、标签、关联项目、备注、置顶、完成状态',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '每日任务ID'
            },
            title: {
              type: 'string',
              description: '新的任务标题'
            },
            date: {
              type: 'string',
              description: '新的任务日期，格式YYYY-MM-DD'
            },
            priority: {
              type: 'string',
              enum: ['高', '中', '低'],
              description: '优先级'
            },
            tags: {
              type: 'string',
              description: '标签，多个用逗号分隔（旧字段，保留兼容）'
            },
            project_id: {
              type: ['number', 'null'],
              description: '关联项目ID；null 表示解除关联；只能关联未开始/进行中的项目'
            },
            notes: {
              type: 'string',
              description: '备注'
            },
            is_pinned: {
              type: 'boolean',
              description: '是否置顶'
            },
            is_completed: {
              type: 'boolean',
              description: '是否完成'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'update_daily_task_status',
        description: '更新每日任务的完成状态',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '每日任务ID'
            },
            is_completed: {
              type: 'boolean',
              description: '是否完成'
            }
          },
          required: ['task_id', 'is_completed']
        }
      },
      {
        name: 'delete_daily_task',
        description: '删除一个每日任务',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '每日任务ID'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'list_daily_subtasks',
        description: '获取指定每日任务的子任务列表',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '每日任务ID'
            }
          },
          required: ['task_id']
        }
      },
      {
        name: 'create_daily_subtask',
        description: '为指定每日任务创建一个子任务',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: {
              type: 'number',
              description: '每日任务ID'
            },
            title: {
              type: 'string',
              description: '子任务标题'
            }
          },
          required: ['task_id', 'title']
        }
      },
      {
        name: 'update_daily_subtask',
        description: '更新每日任务子任务，支持标题和完成状态',
        inputSchema: {
          type: 'object',
          properties: {
            subtask_id: {
              type: 'number',
              description: '子任务ID'
            },
            title: {
              type: 'string',
              description: '新的子任务标题'
            },
            is_completed: {
              type: 'boolean',
              description: '是否完成'
            }
          },
          required: ['subtask_id']
        }
      },
      {
        name: 'delete_daily_subtask',
        description: '删除一个每日任务子任务',
        inputSchema: {
          type: 'object',
          properties: {
            subtask_id: {
              type: 'number',
              description: '子任务ID'
            }
          },
          required: ['subtask_id']
        }
      },
      // 提醒事项：列表 / 分区 / 提醒 / 附件
      {
        name: 'list_reminder_lists',
        description: '列出提醒事项列表，包含未完成数量',
        inputSchema: { type: 'object', properties: {}, required: [] }
      },
      {
        name: 'create_reminder_list',
        description: '创建提醒事项列表',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '列表名称' },
            color: { type: 'string', description: '颜色 key，如 red/orange/green/blue/purple/gray' },
            icon: { type: 'string', description: '图标名，默认 list' },
            kind: { type: 'string', enum: ['standard', 'shopping'], description: '列表类型，默认 standard' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_reminder_list',
        description: '修改提醒事项列表名称、颜色、图标、置顶或排序',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '列表ID' },
            name: { type: 'string', description: '新名称' },
            color: { type: 'string', description: '颜色 key' },
            icon: { type: 'string', description: '图标名' },
            is_pinned: { type: 'boolean', description: '是否置顶' },
            sort_order: { type: 'number', description: '排序值' }
          },
          required: ['list_id']
        }
      },
      {
        name: 'delete_reminder_list',
        description: '删除提醒事项列表，其中的提醒会移到最近删除',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '列表ID' }
          },
          required: ['list_id']
        }
      },
      {
        name: 'reorder_reminder_lists',
        description: '按给定顺序重排提醒事项列表',
        inputSchema: {
          type: 'object',
          properties: {
            list_ids: { type: 'array', items: { type: 'number' }, description: '按新顺序排列的列表ID数组' }
          },
          required: ['list_ids']
        }
      },
      {
        name: 'list_reminder_sections',
        description: '列出提醒事项分区，可按列表筛选',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '列表ID，不填则列出全部分区' }
          },
          required: []
        }
      },
      {
        name: 'create_reminder_section',
        description: '在指定列表中创建分区',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '列表ID' },
            name: { type: 'string', description: '分区名称' }
          },
          required: ['list_id', 'name']
        }
      },
      {
        name: 'update_reminder_section',
        description: '修改分区名称或折叠状态',
        inputSchema: {
          type: 'object',
          properties: {
            section_id: { type: 'number', description: '分区ID' },
            name: { type: 'string', description: '新名称' },
            is_collapsed: { type: 'boolean', description: '是否折叠' }
          },
          required: ['section_id']
        }
      },
      {
        name: 'delete_reminder_section',
        description: '删除分区，其中的提醒会回到未分区',
        inputSchema: {
          type: 'object',
          properties: {
            section_id: { type: 'number', description: '分区ID' }
          },
          required: ['section_id']
        }
      },
      {
        name: 'restore_reminder_section',
        description: '恢复刚删除的分区，并可把原提醒放回分区',
        inputSchema: {
          type: 'object',
          properties: {
            section_id: { type: 'number', description: '分区ID' },
            reminder_ids: { type: 'array', items: { type: 'number' }, description: '要放回分区的提醒ID数组' }
          },
          required: ['section_id']
        }
      },
      {
        name: 'list_reminders',
        description: '列出提醒事项，可按列表、完成状态、旗标、日期范围或关键词筛选',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '列表ID' },
            completed: { type: 'boolean', description: '按完成状态筛选' },
            flagged: { type: 'boolean', description: '按旗标筛选' },
            query: { type: 'string', description: '标题/备注/标签关键词' },
            date_from: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            date_to: { type: 'string', description: '结束日期 YYYY-MM-DD' },
            limit: { type: 'number', description: '返回上限，默认 200' }
          },
          required: []
        }
      },
      {
        name: 'get_reminder',
        description: '获取单条提醒的完整信息，含分区、子任务、附件',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_id: { type: 'number', description: '提醒ID（daily_tasks.id）' }
          },
          required: ['reminder_id']
        }
      },
      {
        name: 'create_reminder',
        description: '创建提醒事项，支持列表、分区、截止日期、提醒时间、优先级、旗标、标签、链接和重复规则',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '标题' },
            list_id: { type: 'number', description: '列表ID，不填使用默认列表' },
            section_id: { type: 'number', description: '分区ID' },
            project_id: { type: ['number', 'null'], description: '关联项目ID，null 表示不关联' },
            date: { type: 'string', description: '截止日期 YYYY-MM-DD，可留空表示无日期' },
            due_time: { type: 'string', description: '截止时间 HH:mm' },
            remind_time: { type: 'string', description: '提醒时间 HH:mm' },
            priority: { type: 'string', enum: ['无', '低', '中', '高'], description: '优先级，默认无' },
            is_flagged: { type: 'boolean', description: '是否加旗标' },
            tags: { type: 'string', description: '标签，多个用逗号分隔' },
            notes: { type: 'string', description: '备注' },
            url: { type: 'string', description: '关联链接' },
            recurrence_type: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom'], description: '重复方式' },
            recurrence_value: { type: 'string', description: 'weekly 用 1,3,5；custom 用 数量:单位（day/week/month/year）' },
            recurrence_end_date: { type: 'string', description: '重复截止日期 YYYY-MM-DD' },
            repeat_from_completion: { type: 'boolean', description: '是否完成后才开始下一次' }
          },
          required: ['title']
        }
      },
      {
        name: 'update_reminder',
        description: '修改提醒事项的任意字段，包含完成状态（会自动生成下一次重复提醒）',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_id: { type: 'number', description: '提醒ID' },
            title: { type: 'string', description: '新标题' },
            list_id: { type: 'number', description: '移动到列表ID' },
            section_id: { type: 'number', description: '移动到分区ID，传 null 表示取消分区' },
            project_id: { type: ['number', 'null'], description: '关联项目ID，null 表示取消关联' },
            date: { type: 'string', description: '截止日期 YYYY-MM-DD，传空字符串表示清除' },
            due_time: { type: 'string', description: '截止时间 HH:mm' },
            remind_time: { type: 'string', description: '提醒时间 HH:mm' },
            priority: { type: 'string', enum: ['无', '低', '中', '高'], description: '优先级' },
            is_flagged: { type: 'boolean', description: '是否加旗标' },
            tags: { type: 'string', description: '标签' },
            notes: { type: 'string', description: '备注' },
            url: { type: 'string', description: '关联链接' },
            recurrence_type: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom'], description: '重复方式' },
            recurrence_value: { type: 'string', description: '重复参数' },
            recurrence_end_date: { type: 'string', description: '重复截止日期' },
            repeat_from_completion: { type: 'boolean', description: '是否完成后才开始下一次' },
            is_completed: { type: 'boolean', description: '完成状态' }
          },
          required: ['reminder_id']
        }
      },
      {
        name: 'complete_reminder',
        description: '完成或取消完成提醒；完成重复提醒会生成下一次',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_id: { type: 'number', description: '提醒ID' },
            is_completed: { type: 'boolean', description: '是否完成，默认 true' }
          },
          required: ['reminder_id']
        }
      },
      {
        name: 'delete_reminder',
        description: '删除提醒（软删除，可在最近删除中恢复）',
        inputSchema: {
          type: 'object',
          properties: { reminder_id: { type: 'number', description: '提醒ID' } },
          required: ['reminder_id']
        }
      },
      {
        name: 'restore_reminder',
        description: '恢复最近删除的提醒',
        inputSchema: {
          type: 'object',
          properties: { reminder_id: { type: 'number', description: '提醒ID' } },
          required: ['reminder_id']
        }
      },
      {
        name: 'purge_reminder',
        description: '永久删除提醒及其子任务、附件，不可恢复',
        inputSchema: {
          type: 'object',
          properties: { reminder_id: { type: 'number', description: '提醒ID' } },
          required: ['reminder_id']
        }
      },
      {
        name: 'list_recently_deleted_reminders',
        description: '列出最近删除的提醒',
        inputSchema: {
          type: 'object',
          properties: {
            limit: { type: 'number', description: '返回上限，默认 50' }
          },
          required: []
        }
      },
      {
        name: 'move_reminders',
        description: '批量把提醒移动到另一个列表或分区',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_ids: { type: 'array', items: { type: 'number' }, description: '提醒ID数组' },
            list_id: { type: 'number', description: '目标列表ID' },
            section_id: { type: 'number', description: '目标分区ID，可空' }
          },
          required: ['reminder_ids', 'list_id']
        }
      },
      {
        name: 'duplicate_reminder',
        description: '复制一条提醒',
        inputSchema: {
          type: 'object',
          properties: { reminder_id: { type: 'number', description: '提醒ID' } },
          required: ['reminder_id']
        }
      },
      {
        name: 'clear_completed_reminders',
        description: '清理已完成的提醒（软删除）',
        inputSchema: {
          type: 'object',
          properties: {
            list_id: { type: 'number', description: '只清理指定列表，不填则全部' },
            before: { type: 'string', description: '只清理该时间之前完成的，格式 YYYY-MM-DD 或 YYYY-MM-DD HH:mm:ss' }
          },
          required: []
        }
      },
      {
        name: 'reorder_reminders',
        description: '按给定顺序重排提醒，可同时指定分区',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_ids: { type: 'array', items: { type: 'number' }, description: '按新顺序排列的提醒ID数组' },
            section_id: { type: 'number', description: '分区ID；不填则保持原分区' }
          },
          required: ['reminder_ids']
        }
      },
      {
        name: 'list_reminder_attachments',
        description: '列出提醒的附件',
        inputSchema: {
          type: 'object',
          properties: { reminder_id: { type: 'number', description: '提醒ID' } },
          required: ['reminder_id']
        }
      },
      {
        name: 'add_reminder_attachment',
        description: '把本机文件作为附件添加到提醒（最大 50MB）',
        inputSchema: {
          type: 'object',
          properties: {
            reminder_id: { type: 'number', description: '提醒ID' },
            file_path: { type: 'string', description: '本机文件绝对路径' }
          },
          required: ['reminder_id', 'file_path']
        }
      },
      {
        name: 'delete_reminder_attachment',
        description: '删除提醒附件',
        inputSchema: {
          type: 'object',
          properties: { attachment_id: { type: 'number', description: '附件ID' } },
          required: ['attachment_id']
        }
      },
      {
        name: 'list_project_documents',
        description: '列出项目附件记录',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            }
          },
          required: ['project_id']
        }
      },
      {
        name: 'create_document',
        description: '创建项目附件元数据记录（不上传文件内容）',
        inputSchema: {
          type: 'object',
          properties: {
            project_id: {
              type: 'number',
              description: '项目ID'
            },
            filename: {
              type: 'string',
              description: '存储文件名'
            },
            original_filename: {
              type: 'string',
              description: '原始文件名'
            },
            file_size: {
              type: 'number',
              description: '文件大小，单位字节'
            },
            mime_type: {
              type: 'string',
              description: 'MIME 类型'
            }
          },
          required: ['project_id', 'filename', 'original_filename']
        }
      },
      {
        name: 'update_document',
        description: '修改项目附件，可更新显示文件名、MIME 类型、文件大小，或用 base64 内容替换本地文件',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'number',
              description: '附件ID'
            },
            original_filename: {
              type: 'string',
              description: '新的显示文件名'
            },
            mime_type: {
              type: 'string',
              description: '新的 MIME 类型'
            },
            file_size: {
              type: 'number',
              description: '文件大小，单位字节；未替换文件内容时可手动更新'
            },
            data_base64: {
              type: 'string',
              description: '新的文件内容，base64 编码；传入后文件大小自动按实际内容更新'
            }
          },
          required: ['document_id']
        }
      },
      {
        name: 'delete_document',
        description: '删除一个项目附件记录及其本地文件（如果存在）',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'number',
              description: '附件ID'
            }
          },
          required: ['document_id']
        }
      },
      {
        name: 'get_statistics',
        description: '获取任务完成统计数据',
        inputSchema: {
          type: 'object',
          properties: {
            days: {
              type: 'number',
              description: '统计天数，默认为30天'
            }
          },
          required: []
        }
      },

      // 习惯
      {
        name: 'list_habits',
        description: '获取所有习惯列表（不含已归档）',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'get_habit',
        description: '获取习惯详情，包括最近打卡记录',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            }
          },
          required: ['habit_id']
        }
      },
      {
        name: 'create_habit',
        description: '创建一个新习惯',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: '习惯名称'
            },
            color: {
              type: 'string',
              description: '颜色，例如 #10b981'
            },
            icon: {
              type: 'string',
              description: 'FontAwesome 图标类，例如 fas fa-fire'
            }
          },
          required: ['name']
        }
      },
      {
        name: 'update_habit',
        description: '更新习惯信息',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            },
            name: {
              type: 'string',
              description: '习惯名称'
            },
            color: {
              type: 'string',
              description: '颜色'
            },
            icon: {
              type: 'string',
              description: '图标类'
            }
          },
          required: ['habit_id']
        }
      },
      {
        name: 'delete_habit',
        description: '删除一个习惯及其所有打卡记录',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            }
          },
          required: ['habit_id']
        }
      },
      {
        name: 'archive_habit',
        description: '归档或取消归档习惯',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            },
            is_archived: {
              type: 'boolean',
              description: '是否归档'
            }
          },
          required: ['habit_id', 'is_archived']
        }
      },

      // 习惯打卡
      {
        name: 'list_habit_checkins',
        description: '列出习惯打卡记录，可按习惯ID和日期范围筛选',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID（可选）'
            },
            start_date: {
              type: 'string',
              description: '开始日期 YYYY-MM-DD（可选）'
            },
            end_date: {
              type: 'string',
              description: '结束日期 YYYY-MM-DD（可选）'
            }
          },
          required: []
        }
      },
      {
        name: 'create_habit_checkin',
        description: '为习惯添加一条打卡记录',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            },
            checkin_date: {
              type: 'string',
              description: '打卡日期 YYYY-MM-DD，默认为今天'
            },
            level: {
              type: 'number',
              description: '打卡等级 1-4，默认为2'
            },
            note: {
              type: 'string',
              description: '备注'
            }
          },
          required: ['habit_id']
        }
      },
      {
        name: 'update_habit_checkin',
        description: '更新打卡记录的等级或备注',
        inputSchema: {
          type: 'object',
          properties: {
            checkin_id: {
              type: 'number',
              description: '打卡ID'
            },
            level: {
              type: 'number',
              description: '等级 1-4'
            },
            note: {
              type: 'string',
              description: '备注'
            }
          },
          required: ['checkin_id']
        }
      },
      {
        name: 'delete_habit_checkin',
        description: '删除一条打卡记录',
        inputSchema: {
          type: 'object',
          properties: {
            checkin_id: {
              type: 'number',
              description: '打卡ID'
            }
          },
          required: ['checkin_id']
        }
      },
      {
        name: 'checkin_today',
        description: '为指定习惯进行今日打卡（如果已存在则更新）',
        inputSchema: {
          type: 'object',
          properties: {
            habit_id: {
              type: 'number',
              description: '习惯ID'
            },
            level: {
              type: 'number',
              description: '等级 1-4，默认为2'
            },
            note: {
              type: 'string',
              description: '备注'
            }
          },
          required: ['habit_id']
        }
      },

      // 桌面便签
      {
        name: 'list_desktop_notes',
        description: '列出桌面便签，可按分类或项目筛选',
        inputSchema: {
          type: 'object',
          properties: {
            category: {
              type: 'string',
              description: '分类名称（可选）'
            },
            project_id: {
              type: 'number',
              description: '项目ID（可选）'
            }
          },
          required: []
        }
      },
      {
        name: 'get_desktop_note',
        description: '获取桌面便签详情',
        inputSchema: {
          type: 'object',
          properties: {
            note_id: {
              type: 'number',
              description: '便签ID'
            }
          },
          required: ['note_id']
        }
      },
      {
        name: 'create_desktop_note',
        description: '创建一个桌面便签',
        inputSchema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: '标题'
            },
            content: {
              type: 'string',
              description: '内容'
            },
            category: {
              type: 'string',
              description: '分类'
            },
            project_ids: {
              type: 'array',
              items: { type: 'number' },
              description: '关联项目ID列表'
            }
          },
          required: ['content']
        }
      },
      {
        name: 'update_desktop_note',
        description: '更新桌面便签',
        inputSchema: {
          type: 'object',
          properties: {
            note_id: {
              type: 'number',
              description: '便签ID'
            },
            title: {
              type: 'string',
              description: '标题'
            },
            content: {
              type: 'string',
              description: '内容'
            },
            category: {
              type: 'string',
              description: '分类'
            },
            is_pinned: {
              type: 'boolean',
              description: '是否置顶'
            },
            project_ids: {
              type: 'array',
              items: { type: 'number' },
              description: '关联项目ID列表。传空数组表示取消所有项目关联'
            }
          },
          required: ['note_id']
        }
      },
      {
        name: 'patch_desktop_note',
        description: '对便签正文做精确局部替换：把 find 这段原文整体换成 replace，正文其他内容不动（比 update_desktop_note 传整段 content 安全）。默认要求 find 在正文中恰好出现一次，出现多次时须用更长的上下文、occurrence 指定第几次或 replace_all',
        inputSchema: {
          type: 'object',
          properties: {
            note_id: {
              type: 'number',
              description: '便签ID'
            },
            find: {
              type: 'string',
              description: '要被替换的原文片段，必须与便签正文完全一致'
            },
            replace: {
              type: 'string',
              description: '替换后的文本；传空字符串表示删除该片段'
            },
            occurrence: {
              type: 'number',
              description: 'find 出现多次时替换第几次（从 1 开始计），与 replace_all 互斥'
            },
            replace_all: {
              type: 'boolean',
              description: '是否替换全部匹配，默认 false，与 occurrence 互斥'
            },
            expected_content_hash: {
              type: 'string',
              description: '可选乐观并发校验：必须等于当前正文的内容哈希（get_desktop_note 会返回），不一致则拒绝替换'
            },
            expected_updated_at: {
              type: 'string',
              description: '可选乐观并发校验：必须等于当前便签更新时间（get_desktop_note 会返回）。注意精度为秒，同一秒内多次修改区分不了，优先用 expected_content_hash'
            }
          },
          required: ['note_id', 'find', 'replace']
        }
      },
      {
        name: 'delete_desktop_note',
        description: '删除一个桌面便签',
        inputSchema: {
          type: 'object',
          properties: {
            note_id: {
              type: 'number',
              description: '便签ID'
            }
          },
          required: ['note_id']
        }
      },

      // 分类
      {
        name: 'list_categories',
        description: '列出所有便签分类',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'create_category',
        description: '创建一个便签分类',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: '分类名称'
            }
          },
          required: ['name']
        }
      },
      {
        name: 'delete_category',
        description: '删除一个便签分类',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: '分类名称'
            }
          },
          required: ['name']
        }
      },

      // 日历
      {
        name: 'list_calendar_labels',
        description: '列出本地日历标签（日程、课程、提醒事项及自定义标签），创建日程前可先查看可用标签',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'create_calendar_label',
        description: '创建本地日历标签（分类）',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '标签名称' },
            color: { type: 'string', description: '十六进制颜色，如 #3b82f6' },
            is_visible: { type: 'boolean', description: '是否显示，默认显示' },
            sort_order: { type: 'number', description: '排序值' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_calendar_label',
        description: '修改日历标签名称、颜色、可见性或排序',
        inputSchema: {
          type: 'object',
          properties: {
            calendar_id: { type: 'number', description: '日历标签ID' },
            name: { type: 'string', description: '新名称' },
            color: { type: 'string', description: '十六进制颜色，如 #3b82f6' },
            is_visible: { type: 'boolean', description: '是否显示' },
            sort_order: { type: 'number', description: '排序值' }
          },
          required: ['calendar_id']
        }
      },
      {
        name: 'delete_calendar_label',
        description: '删除日历标签，其中的日程会移到「日程」；内置的日程/课程/提醒事项不能删除',
        inputSchema: {
          type: 'object',
          properties: {
            calendar_id: { type: 'number', description: '日历标签ID' }
          },
          required: ['calendar_id']
        }
      },
      {
        name: 'get_calendar_event',
        description: '获取单个日程的完整信息（含标签、重复规则、备注、地点）',
        inputSchema: {
          type: 'object',
          properties: {
            event_id: { type: 'number', description: '日程ID' }
          },
          required: ['event_id']
        }
      },
      {
        name: 'search_calendar_events',
        description: '按关键词搜索日程标题、备注和地点',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: '搜索关键词' }
          },
          required: ['query']
        }
      },
      {
        name: 'list_calendar_events',
        description: '按日期范围列出日历日程、课程或提醒事项。日期格式 YYYY-MM-DD',
        inputSchema: {
          type: 'object',
          properties: {
            start_date: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            end_date: { type: 'string', description: '结束日期 YYYY-MM-DD' },
            calendar: { type: 'string', description: '可选：标签名，如 日程、课程、提醒事项' }
          },
          required: ['start_date', 'end_date']
        }
      },
      {
        name: 'create_calendar_event',
        description: '创建日历日程、课程或提醒事项。支持每天/工作日/每周/每月/每年/每年农历重复；农历重复用 recurrence_value="8,13"（农历月,农历日）',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '标题' },
            start_date: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            end_date: { type: 'string', description: '结束日期 YYYY-MM-DD，可选，默认同开始日期' },
            start_time: { type: 'string', description: '开始时间 HH:mm，全天可省略' },
            end_time: { type: 'string', description: '结束时间 HH:mm，全天可省略' },
            all_day: { type: 'boolean', description: '是否全天；提醒事项会自动设为全天' },
            kind: { type: 'string', enum: ['event', 'class', 'reminder'], description: '类型，默认 event' },
            calendar: { type: 'string', description: '标签名，默认按 kind 选择 日程/课程/提醒事项' },
            location: { type: 'string', description: '地点' },
            notes: { type: 'string', description: '备注' },
            recurrence_type: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'lunarYearly'], description: '重复方式，默认 none' },
            recurrence_value: { type: 'string', description: 'weekly 用 1,3,5；lunarYearly 用 农历月,农历日，如 8,13' },
            recurrence_end_date: { type: 'string', description: '重复截止日期 YYYY-MM-DD，可选' }
          },
          required: ['title', 'start_date']
        }
      },
      {
        name: 'update_calendar_event',
        description: '修改日历日程、课程或提醒事项；重复日程可用 scope 指定仅此次/此次及未来/整个系列',
        inputSchema: {
          type: 'object',
          properties: {
            event_id: { type: 'number', description: '日程ID' },
            title: { type: 'string', description: '新标题' },
            start_date: { type: 'string', description: '新开始日期 YYYY-MM-DD' },
            end_date: { type: 'string', description: '新结束日期 YYYY-MM-DD' },
            start_time: { type: 'string', description: '新开始时间 HH:mm' },
            end_time: { type: 'string', description: '新结束时间 HH:mm' },
            all_day: { type: 'boolean', description: '是否全天' },
            calendar: { type: 'string', description: '新标签名' },
            location: { type: 'string', description: '地点' },
            notes: { type: 'string', description: '备注' },
            recurrence_type: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'lunarYearly'], description: '重复方式' },
            recurrence_value: { type: 'string', description: 'weekly 用 1,3,5；lunarYearly 用 农历月,农历日' },
            recurrence_end_date: { type: 'string', description: '重复截止日期 YYYY-MM-DD' },
            scope: { type: 'string', enum: ['this', 'future', 'all'], description: '重复日程修改范围，默认 all' },
            occurrence_date: { type: 'string', description: '重复日程的原日期 YYYY-MM-DD（scope 为 this/future 时必填）' }
          },
          required: ['event_id']
        }
      },
      {
        name: 'delete_calendar_event',
        description: '删除日历日程、课程或提醒事项；重复日程可只删某一次',
        inputSchema: {
          type: 'object',
          properties: {
            event_id: { type: 'number', description: '日程ID' },
            scope: { type: 'string', enum: ['this', 'future', 'all'], description: '删除范围，默认 all' },
            occurrence_date: { type: 'string', description: '重复日程的原日期 YYYY-MM-DD（scope 为 this/future 时必填）' }
          },
          required: ['event_id']
        }
      },
      {
        name: 'convert_lunar_date',
        description: '把农历日期转换成对应的阳历日期，用于创建每年农历重复的提醒（如农历生日）',
        inputSchema: {
          type: 'object',
          properties: {
            lunar_year: { type: 'number', description: '农历年，如 2026' },
            lunar_month: { type: 'number', description: '农历月 1-12' },
            lunar_day: { type: 'number', description: '农历日 1-30' }
          },
          required: ['lunar_year', 'lunar_month', 'lunar_day']
        }
      },
      {
        name: 'list_expenses',
        description: '列出报销台账记录（金额、经费、状态、提交/到账日期、凭证数量），可按状态或经费过滤',
        inputSchema: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['待凭证', '待提交', '审批中', '已到账', '已退回'], description: '按状态过滤' },
            fund: { type: 'string', description: '按经费名称过滤' },
            fund_id: { type: ['number', 'string'], description: '按经费ID过滤，传 none 只看未指定经费的记录' },
            from: { type: 'string', description: '发生日不早于 YYYY-MM-DD' },
            to: { type: 'string', description: '发生日不晚于 YYYY-MM-DD' }
          }
        }
      },
      {
        name: 'create_expense',
        description: '记录一笔待报销费用（金额、事项、经费来源），状态默认待凭证',
        inputSchema: {
          type: 'object',
          properties: {
            item: { type: 'string', description: '事项，如「顺丰寄样品」' },
            amount: { type: 'number', description: '金额，单位元' },
            fund: { type: 'string', description: '经费来源名称，需已在 App 里创建' },
            fund_id: { type: ['number', 'null'], description: '经费ID，优先于 fund；null 表示无经费' },
            spent_on: { type: 'string', description: '费用发生日 YYYY-MM-DD，默认今天' },
            status: { type: 'string', enum: ['待凭证', '待提交', '审批中', '已到账', '已退回'], description: '状态，默认待凭证' },
            submitted_on: { type: 'string', description: '提交财务日期 YYYY-MM-DD' },
            reimbursed_on: { type: 'string', description: '到账日期 YYYY-MM-DD' },
            note: { type: 'string', description: '备注：发票号、报销单号、经办人…' },
            tags: { type: 'string', description: '标签，多个用逗号分隔；不存在的会自动创建' }
          },
          required: ['item', 'amount']
        }
      },
      {
        name: 'update_expense',
        description: '修改一笔报销，常用于推进状态：待凭证 → 待提交 → 审批中 → 已到账（或已退回）',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '报销记录ID' },
            item: { type: 'string', description: '事项' },
            amount: { type: 'number', description: '金额' },
            fund: { type: 'string', description: '经费来源名称' },
            fund_id: { type: ['number', 'null'], description: '经费ID，优先于 fund；传 null 清空经费' },
            spent_on: { type: 'string', description: '费用发生日 YYYY-MM-DD' },
            status: { type: 'string', enum: ['待凭证', '待提交', '审批中', '已到账', '已退回'], description: '状态' },
            submitted_on: { type: 'string', description: '提交日期 YYYY-MM-DD' },
            reimbursed_on: { type: 'string', description: '到账日期 YYYY-MM-DD' },
            note: { type: 'string', description: '备注' },
            tags: { type: 'string', description: '标签，多个用逗号分隔；传空字符串清空' }
          },
          required: ['expense_id']
        }
      },
      {
        name: 'delete_expense',
        description: '删除一笔报销记录（软删除，可在 App 里撤回或恢复）',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '报销记录ID' }
          },
          required: ['expense_id']
        }
      },
      {
        name: 'restore_expense',
        description: '恢复一笔被删除的报销记录',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '报销记录ID' }
          },
          required: ['expense_id']
        }
      },
      {
        name: 'get_expense',
        description: '查看单笔报销的完整信息：金额、经费、状态、各日期、备注、标签、凭证文件列表',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '报销记录ID' }
          },
          required: ['expense_id']
        }
      },
      {
        name: 'list_expense_funds',
        description: '列出经费项目：总额、已用、剩余、起止时间、笔数',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_expense_fund',
        description: '创建经费项目（可设总额与起止时间），报销记账前经费必须已存在',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '经费名称，如「国自然青年」' },
            budget: { type: 'number', description: '总额，0 或留空表示不限额' },
            start_date: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            end_date: { type: 'string', description: '结束日期 YYYY-MM-DD' },
            note: { type: 'string', description: '备注：项目编号、负责人…' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_expense_fund',
        description: '修改经费项目（名称、总额、起止时间、备注）',
        inputSchema: {
          type: 'object',
          properties: {
            fund_id: { type: 'number', description: '经费ID' },
            name: { type: 'string', description: '新名称' },
            budget: { type: 'number', description: '总额' },
            start_date: { type: 'string', description: '开始日期 YYYY-MM-DD，传空字符串清除' },
            end_date: { type: 'string', description: '结束日期 YYYY-MM-DD，传空字符串清除' },
            note: { type: 'string', description: '备注' }
          },
          required: ['fund_id']
        }
      },
      {
        name: 'delete_expense_fund',
        description: '删除经费项目；它名下的报销记录会回到「未指定」，不会被删除',
        inputSchema: {
          type: 'object',
          properties: {
            fund_id: { type: 'number', description: '经费ID' }
          },
          required: ['fund_id']
        }
      },
      {
        name: 'list_expense_tags',
        description: '列出报销标签及各自的使用次数',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_expense_tag',
        description: '创建报销标签',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '标签名' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_expense_tag',
        description: '重命名报销标签',
        inputSchema: {
          type: 'object',
          properties: {
            tag_id: { type: 'number', description: '标签ID' },
            name: { type: 'string', description: '新标签名' }
          },
          required: ['tag_id', 'name']
        }
      },
      {
        name: 'delete_expense_tag',
        description: '删除报销标签（只解除关联，不删报销记录）',
        inputSchema: {
          type: 'object',
          properties: {
            tag_id: { type: 'number', description: '标签ID' }
          },
          required: ['tag_id']
        }
      },
      {
        name: 'add_expense_receipt',
        description: '给某笔报销添加凭证：传本地文件路径，文件会被复制进 App 的凭证库',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '报销记录ID' },
            file_path: { type: 'string', description: '本地文件绝对路径（PDF / 图片）' }
          },
          required: ['expense_id', 'file_path']
        }
      },
      {
        name: 'rename_expense_receipt',
        description: '重命名某个报销凭证',
        inputSchema: {
          type: 'object',
          properties: {
            receipt_id: { type: 'number', description: '凭证ID（见 get_expense）' },
            name: { type: 'string', description: '新文件名' }
          },
          required: ['receipt_id', 'name']
        }
      },
      {
        name: 'delete_expense_receipt',
        description: '删除某个报销凭证（含磁盘文件）',
        inputSchema: {
          type: 'object',
          properties: {
            receipt_id: { type: 'number', description: '凭证ID' }
          },
          required: ['receipt_id']
        }
      },
      {
        name: 'export_expense_receipts',
        description: '把凭证打包成 zip；不传 expense_id 就导出全部',
        inputSchema: {
          type: 'object',
          properties: {
            expense_id: { type: 'number', description: '只导出这一笔，省略则导出全部' },
            target_path: { type: 'string', description: 'zip 保存路径，省略则存到下载文件夹' }
          }
        }
      },
      {
        name: 'list_finance_accounts',
        description: '列出财务账户：ID、名称、类型、余额、备注',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_finance_account',
        description: '新建一个财务账户（银行卡/支付账户/投资/现金/信用卡/其他）',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '账户名称，不能重复' },
            type: { type: 'string', enum: ['bank', 'payment', 'invest', 'cash', 'credit', 'other'], description: '账户类型，默认 bank' },
            balance: { type: 'number', description: '当前余额，信用卡正数会自动按欠款记为负数' },
            note: { type: 'string', description: '备注，如尾号/用途' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_finance_account',
        description: '修改财务账户名称、类型、余额或备注，未传字段保持原值',
        inputSchema: {
          type: 'object',
          properties: {
            account_id: { type: 'number', description: '账户ID' },
            name: { type: 'string', description: '新名称' },
            type: { type: 'string', enum: ['bank', 'payment', 'invest', 'cash', 'credit', 'other'], description: '新类型' },
            balance: { type: 'number', description: '新余额' },
            note: { type: 'string', description: '新备注' }
          },
          required: ['account_id']
        }
      },
      {
        name: 'delete_finance_account',
        description: '删除财务账户；仍有流水关联时会被拒绝',
        inputSchema: {
          type: 'object',
          properties: { account_id: { type: 'number', description: '账户ID' } },
          required: ['account_id']
        }
      },
      {
        name: 'list_finance_account_documents',
        description: '列出财务账户关联的历史明细文件（银行账单、流水导出等）；可按账户过滤',
        inputSchema: {
          type: 'object',
          properties: {
            account_id: { type: 'number', description: '账户ID，省略则列出所有账户的明细文件' },
            account: { type: 'string', description: '账户名称（未传 account_id 时使用）' }
          }
        }
      },
      {
        name: 'add_finance_account_document',
        description: '给财务账户添加历史明细文件：传本地文件路径，文件会被复制进 App 的账户明细库（最大 50MB）',
        inputSchema: {
          type: 'object',
          properties: {
            account_id: { type: 'number', description: '账户ID' },
            account: { type: 'string', description: '账户名称（未传 account_id 时使用）' },
            file_path: { type: 'string', description: '本地文件绝对路径（PDF / Excel / CSV / OFX / 图片等）' },
            name: { type: 'string', description: '显示文件名（可选，默认取原文件名）' },
            note: { type: 'string', description: '备注（可选）' }
          },
          required: ['file_path']
        }
      },
      {
        name: 'rename_finance_account_document',
        description: '重命名账户的历史明细文件（只改显示文件名）',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: { type: 'number', description: '历史明细文件ID（见 list_finance_account_documents）' },
            name: { type: 'string', description: '新文件名' }
          },
          required: ['document_id', 'name']
        }
      },
      {
        name: 'delete_finance_account_document',
        description: '删除账户的历史明细文件（含磁盘文件）',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: { type: 'number', description: '历史明细文件ID' }
          },
          required: ['document_id']
        }
      },
      {
        name: 'list_finance_categories',
        description: '列出财务支出分类和收入分类',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_finance_category',
        description: '新建财务支出或收入分类，可指定图标',
        inputSchema: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['expense', 'income'], description: '分类归属：expense 支出 / income 收入' },
            name: { type: 'string', description: '分类名称' },
            icon: { type: 'string', description: '图标键名（可选，如 utensils、bag、car、home、wallet 等）' }
          },
          required: ['kind', 'name']
        }
      },
      {
        name: 'update_finance_category',
        description: '修改财务分类名称或图标，改名会同步更新关联流水的分类',
        inputSchema: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['expense', 'income'], description: '分类归属' },
            name: { type: 'string', description: '当前分类名称' },
            new_name: { type: 'string', description: '新名称（可选）' },
            icon: { type: 'string', description: '新图标键名（可选）' }
          },
          required: ['kind', 'name']
        }
      },
      {
        name: 'delete_finance_category',
        description: '删除财务分类；该分类下仍有流水时会被拒绝',
        inputSchema: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['expense', 'income'], description: '分类归属' },
            name: { type: 'string', description: '分类名称' }
          },
          required: ['kind', 'name']
        }
      },
      {
        name: 'list_finance_tags',
        description: '列出财务标签及使用次数',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_finance_tag',
        description: '新建财务标签',
        inputSchema: {
          type: 'object',
          properties: { name: { type: 'string', description: '标签名称，不能重复' } },
          required: ['name']
        }
      },
      {
        name: 'update_finance_tag',
        description: '重命名财务标签',
        inputSchema: {
          type: 'object',
          properties: {
            tag_id: { type: 'number', description: '标签ID' },
            name: { type: 'string', description: '新名称' }
          },
          required: ['tag_id', 'name']
        }
      },
      {
        name: 'delete_finance_tag',
        description: '删除财务标签，并解除它与流水的关联（不会删除流水）',
        inputSchema: {
          type: 'object',
          properties: { tag_id: { type: 'number', description: '标签ID' } },
          required: ['tag_id']
        }
      },
      {
        name: 'list_finance_transactions',
        description: '查询财务流水，可按月份、日期范围、类型、分类、账户、关键词过滤；默认按日期倒序显示最近 100 笔',
        inputSchema: {
          type: 'object',
          properties: {
            month: { type: 'string', description: '月份 YYYY-MM，如 2026-11' },
            from: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            to: { type: 'string', description: '结束日期 YYYY-MM-DD' },
            type: { type: 'string', enum: ['expense', 'income', 'transfer'], description: '流水类型' },
            category: { type: 'string', description: '分类名称' },
            account: { type: 'string', description: '账户名称或账户ID' },
            keyword: { type: 'string', description: '在描述、备注、分类、账户名、标签中模糊搜索' },
            limit: { type: 'number', description: '最多返回笔数，默认 100' }
          }
        }
      },
      {
        name: 'create_finance_transaction',
        description: '记一笔财务流水（支出/收入/转账）。转账必须提供转入账户',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['expense', 'income', 'transfer'], description: '类型，默认 expense' },
            amount: { type: 'number', description: '金额，大于 0，单位元' },
            date: { type: 'string', description: '日期 YYYY-MM-DD，省略为今天' },
            time: { type: 'string', description: '时间 HH:mm，省略为当前时间' },
            desc: { type: 'string', description: '描述/商户名称' },
            note: { type: 'string', description: '备注' },
            category: { type: 'string', description: '分类名称；省略时支出为「其他」、收入为「其他收入」' },
            account: { type: 'string', description: '账户名称' },
            account_id: { type: 'number', description: '账户ID，优先于 account' },
            to_account: { type: 'string', description: '转入账户名称（转账必填）' },
            to_account_id: { type: 'number', description: '转入账户ID，优先于 to_account' },
            tags: { type: 'array', items: { type: 'string' }, description: '标签名称或ID列表' }
          },
          required: ['amount', 'account']
        }
      },
      {
        name: 'update_finance_transaction',
        description: '修改一笔财务流水，未传字段保持原值',
        inputSchema: {
          type: 'object',
          properties: {
            transaction_id: { type: 'number', description: '流水ID' },
            type: { type: 'string', enum: ['expense', 'income', 'transfer'], description: '新类型' },
            amount: { type: 'number', description: '新金额' },
            date: { type: 'string', description: '新日期 YYYY-MM-DD' },
            time: { type: 'string', description: '新时间 HH:mm' },
            desc: { type: 'string', description: '新描述' },
            note: { type: 'string', description: '新备注' },
            category: { type: 'string', description: '新分类' },
            account: { type: 'string', description: '新账户名称' },
            account_id: { type: 'number', description: '新账户ID，优先于 account' },
            to_account: { type: 'string', description: '新转入账户名称' },
            to_account_id: { type: 'number', description: '新转入账户ID，优先于 to_account' },
            tags: { type: 'array', items: { type: 'string' }, description: '新标签名称或ID列表；传空数组清空标签' }
          },
          required: ['transaction_id']
        }
      },
      {
        name: 'delete_finance_transaction',
        description: '删除一笔财务流水，并回滚对应账户余额变动',
        inputSchema: {
          type: 'object',
          properties: { transaction_id: { type: 'number', description: '流水ID' } },
          required: ['transaction_id']
        }
      },
      {
        name: 'get_finance_summary',
        description: '获取财务汇总：收入、支出合计、消费（按 stats 规则剔除一次性账面调整后）、结余、分类构成、按月明细和账户余额；默认当月',
        inputSchema: {
          type: 'object',
          properties: {
            month: { type: 'string', description: '月份 YYYY-MM，如 2026-11' },
            year: { type: 'string', description: '年份 YYYY，如 2026；传 month 时以 month 为准' }
          }
        }
      },
      {
        name: 'list_finance_rules',
        description: '查看 BongMaster 数据库中的财务映射与统计口径规则，可按 scope 过滤（stats / mapping / import_special）',
        inputSchema: {
          type: 'object',
          properties: {
            scope: { type: 'string', enum: ['stats', 'mapping', 'import_special'], description: '规则范围，省略则返回全部启用规则' }
          }
        }
      },
      {
        name: 'resolve_finance_category',
        description: '按 BongMaster 数据库中的映射规则推断分类。支付宝可同时传 source_category（原始交易分类）；微信/银行按关键词优先级匹配',
        inputSchema: {
          type: 'object',
          properties: {
            text: { type: 'string', description: '商户名/商品说明/银行摘要等文本' },
            source: { type: 'string', enum: ['alipay', 'wechat', 'bank', 'general'], description: '来源渠道，默认 general' },
            source_category: { type: 'string', description: '支付宝原始交易分类，如「日用百货」' },
            txn_type: { type: 'string', description: '交易类型，如 transfer / redpacket / expense / income' }
          },
          required: ['text']
        }
      },
      {
        name: 'resolve_finance_account',
        description: '按 BongMaster 数据库中的账户映射规则，把支付方式/银行卡字符串解析为付款账户',
        inputSchema: {
          type: 'object',
          properties: {
            payment: { type: 'string', description: '支付方式或银行卡字符串，如「工商银行信用卡(7300)」' }
          },
          required: ['payment']
        }
      },
      {
        name: 'list_investment_holdings',
        description: '列出投资持仓：ID、名称、代码、类型、所属投资账户、份额、最新净值、成本、市值、浮动盈亏、净值更新时间',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_investment_holding',
        description: '新增一只投资持仓（基金/股票/货币基金等），会同步对应投资账户余额并记录快照',
        inputSchema: {
          type: 'object',
          properties: {
            account: { type: 'string', description: '投资账户名称（type=invest）' },
            account_id: { type: 'number', description: '投资账户ID，优先于 account' },
            name: { type: 'string', description: '持仓名称，如「易方达沪深300ETF联接A」' },
            code: { type: 'string', description: '基金代码/股票代码' },
            asset_class: { type: 'string', description: '资产类型：股票类 / 混合型 / 黄金商品 / 货币基金 / 债券类 / 其他' },
            shares: { type: 'number', description: '持有份额/股数' },
            nav: { type: 'number', description: '最新净值/价格' },
            cost: { type: 'number', description: '持仓成本；省略时按 shares*nav 计' },
            note: { type: 'string', description: '备注' }
          },
          required: ['name', 'shares', 'nav']
        }
      },
      {
        name: 'update_investment_holding',
        description: '修改投资持仓的名称、代码、类型、所属账户、份额、净值、成本或备注，未传字段保持原值',
        inputSchema: {
          type: 'object',
          properties: {
            holding_id: { type: 'number', description: '持仓ID' },
            account_id: { type: 'number', description: '新投资账户ID' },
            name: { type: 'string', description: '新名称' },
            code: { type: 'string', description: '新代码' },
            asset_class: { type: 'string', description: '新资产类型' },
            shares: { type: 'number', description: '新份额' },
            nav: { type: 'number', description: '新净值' },
            cost: { type: 'number', description: '新成本' },
            note: { type: 'string', description: '新备注' }
          },
          required: ['holding_id']
        }
      },
      {
        name: 'delete_investment_holding',
        description: '删除一只投资持仓，并同步投资账户余额与快照',
        inputSchema: {
          type: 'object',
          properties: { holding_id: { type: 'number', description: '持仓ID' } },
          required: ['holding_id']
        }
      },
      {
        name: 'sync_investment_navs',
        description: '批量同步持仓最新净值（供外部 MCP / 脚本调用）：更新持仓净值/市值与投资账户余额，并写入一条净值快照；不生成财务收支流水',
        inputSchema: {
          type: 'object',
          properties: {
            updates: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  holding_id: { type: 'number', description: '持仓ID' },
                  code: { type: 'string', description: '基金/股票代码；holding_id 未给时按代码匹配' },
                  name: { type: 'string', description: '持仓名称；holding_id 与 code 未给时按名称匹配' },
                  nav: { type: 'number', description: '最新净值/价格' }
                },
                required: ['nav']
              },
              description: '待更新的持仓净值列表'
            },
            source: { type: 'string', enum: ['mcp', 'manual', 'auto'], description: '快照来源，默认 mcp' },
            snapshot_at: { type: 'string', description: '快照时间 YYYY-MM-DD HH:mm，省略为当前时间' },
            note: { type: 'string', description: '备注' }
          },
          required: ['updates']
        }
      },
      {
        name: 'list_investment_trades',
        description: '查询投资交易记录（买入/卖出/分红/手续费/转入/转出），可按类型、日期范围、持仓过滤',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['buy', 'sell', 'dividend', 'fee', 'transfer_in', 'transfer_out'], description: '交易类型' },
            from: { type: 'string', description: '开始日期 YYYY-MM-DD' },
            to: { type: 'string', description: '结束日期 YYYY-MM-DD' },
            holding: { type: 'string', description: '持仓名称或ID' },
            limit: { type: 'number', description: '最多返回笔数，默认 100' }
          }
        }
      },
      {
        name: 'create_investment_trade',
        description: '记录一笔投资交易：买入/卖出/分红/手续费/转入/转出。买入可指定已有持仓，或传新持仓名称与投资账户自动建仓；资金账户会联动更新余额，不生成财务收支流水',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['buy', 'sell', 'dividend', 'fee', 'transfer_in', 'transfer_out'], description: '交易类型' },
            date: { type: 'string', description: '日期 YYYY-MM-DD，省略为今天' },
            holding_id: { type: 'number', description: '持仓ID（买入/卖出/分红/手续费）' },
            holding_name: { type: 'string', description: '新持仓名称（买入且未给 holding_id 时）' },
            holding_code: { type: 'string', description: '新持仓代码' },
            asset_class: { type: 'string', description: '新持仓资产类型' },
            account_id: { type: 'number', description: '投资账户ID（转入/转出必填；买入新持仓时必填）' },
            shares: { type: 'number', description: '份额/股数（买入、卖出）' },
            nav: { type: 'number', description: '净值/价格（买入、卖出）' },
            amount: { type: 'number', description: '金额（分红、手续费、转入、转出）' },
            fee: { type: 'number', description: '手续费，默认 0' },
            cash_account: { type: 'string', description: '资金账户名称（银行卡/支付账户/现金/投资账户）' },
            cash_account_id: { type: 'number', description: '资金账户ID，优先于 cash_account' },
            note: { type: 'string', description: '备注' }
          },
          required: ['type']
        }
      },
      {
        name: 'delete_investment_trade',
        description: '删除一笔投资交易，并尽量回滚其对持仓、现金与账户余额的影响',
        inputSchema: {
          type: 'object',
          properties: { trade_id: { type: 'number', description: '交易ID' } },
          required: ['trade_id']
        }
      },
      {
        name: 'list_investment_valuations',
        description: '列出投资净值快照历史（总市值、成本、浮动盈亏、已实现盈亏、来源）',
        inputSchema: {
          type: 'object',
          properties: { limit: { type: 'number', description: '最多返回条数，默认 50' } }
        }
      },
      {
        name: 'get_investment_summary',
        description: '获取投资汇总：总市值、持仓成本、浮动盈亏、已实现盈亏、累计收益、收益率、XIRR、持仓与账户概览',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'list_fixed_assets',
        description: '列出固定资产台账：总览指标、资产明细（当前估值、购置成本、估值变动、历史重估记录）、贷款与还款记录。估值变动不计入日常收支。',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'get_fixed_assets_summary',
        description: '获取固定资产汇总：固定资产总值、购置成本、累计估值变动、未偿贷款、固定资产净值、分类构成',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_fixed_asset',
        description: '新增固定资产（房产/汽车/设备/其他）。可选关联购置扣款账户；不填则只登记资产，不扣减银行卡/支付宝（适用于消费流水里已记录大额支出）。',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '资产名称，如 汽车、自住房' },
            category: { type: 'string', enum: ['房产', '汽车', '设备', '其他'], description: '资产类别，默认 其他' },
            usage: { type: 'string', enum: ['自用', '投资'], description: '用途，默认 自用' },
            purchase_date: { type: 'string', description: '购置日期 YYYY-MM-DD' },
            purchase_cost: { type: 'number', description: '购置成本' },
            current_value: { type: 'number', description: '当前估值，省略则等于购置成本' },
            purchase_account_id: { type: 'number', description: '可选：购置扣款账户 ID；填写后会生成账户互转，不记为消费' },
            valuation_method: { type: 'string', enum: ['manual', 'straight_line'], description: '估值方式，默认 manual（手动重估）' },
            note: { type: 'string', description: '备注（估值方式/来源等）' }
          },
          required: ['name']
        }
      },
      {
        name: 'update_fixed_asset',
        description: '修改固定资产基础信息（名称、类别、用途、购置日期、购置成本、估值方式、备注）。修改当前估值请用 record_fixed_asset_valuation。',
        inputSchema: {
          type: 'object',
          properties: {
            asset_id: { type: 'number', description: '固定资产 ID' },
            name: { type: 'string' }, category: { type: 'string', enum: ['房产', '汽车', '设备', '其他'] },
            usage: { type: 'string', enum: ['自用', '投资'] },
            purchase_date: { type: 'string' }, purchase_cost: { type: 'number' },
            valuation_method: { type: 'string', enum: ['manual', 'straight_line'] },
            note: { type: 'string' }
          },
          required: ['asset_id']
        }
      },
      {
        name: 'record_fixed_asset_valuation',
        description: '记录固定资产手动重估（如 AI 爬取二手车行情/房价后录入）。只调整资产当前估值和关联财务账户余额，不计入收入/支出；同时保存重估历史和涨跌额。',
        inputSchema: {
          type: 'object',
          properties: {
            asset_id: { type: 'number', description: '固定资产 ID' },
            value: { type: 'number', description: '新的当前估值' },
            valued_at: { type: 'string', description: '重估日期 YYYY-MM-DD，默认今天' },
            note: { type: 'string', description: '重估说明，如 来源网站/行情日期/估值依据' },
            source: { type: 'string', enum: ['manual', 'auto', 'mcp', 'import'], description: '来源，默认 manual' }
          },
          required: ['asset_id', 'value']
        }
      },
      {
        name: 'dispose_fixed_asset',
        description: '处置/卖出固定资产：清零资产账面价值，单独记录处置作价与处置损益（作价 - 账面价值），可选指定收款账户。处置损益不计入日常收支。',
        inputSchema: {
          type: 'object',
          properties: {
            asset_id: { type: 'number', description: '固定资产 ID' },
            disposed_at: { type: 'string', description: '处置日期 YYYY-MM-DD' },
            proceeds: { type: 'number', description: '处置作价/卖出收款' },
            disposal_account_id: { type: 'number', description: '可选：收款入账账户 ID' },
            note: { type: 'string', description: '处置备注' }
          },
          required: ['asset_id', 'proceeds']
        }
      },
      {
        name: 'list_fixed_asset_loans',
        description: '列出贷款负债：未偿本金、原始本金、利率、期限、关联资产与每次还款明细',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'create_fixed_asset_loan',
        description: '新建贷款（房贷/车贷等），自动生成负债账户，余额为负的未偿本金。可选放款入账账户：填写则同时给该账户加余额；不填则仅记负债（如直接支付给卖方）。',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '贷款名称，如 房贷' },
            principal: { type: 'number', description: '贷款本金' },
            asset_id: { type: 'number', description: '可选：关联的固定资产 ID' },
            start_date: { type: 'string', description: '起始日期 YYYY-MM-DD' },
            term_months: { type: 'number', description: '期限（月）' },
            annual_rate: { type: 'number', description: '年利率（%），如 3.1' },
            disbursement_account_id: { type: 'number', description: '可选：放款到账账户 ID' },
            account_name: { type: 'string', description: '可选：负债账户名称，默认「贷款名（负债）」' },
            note: { type: 'string' }
          },
          required: ['name', 'principal']
        }
      },
      {
        name: 'update_fixed_asset_loan',
        description: '修改贷款基础信息（名称、关联资产、起始日期、期限、年利率、备注）',
        inputSchema: {
          type: 'object',
          properties: {
            loan_id: { type: 'number' }, name: { type: 'string' }, asset_id: { type: 'number' },
            start_date: { type: 'string' }, term_months: { type: 'number' }, annual_rate: { type: 'number' }, note: { type: 'string' }
          },
          required: ['loan_id']
        }
      },
      {
        name: 'delete_fixed_asset_loan',
        description: '删除尚未还款的贷款并撤销其负债账户（如有放款流水会一并回滚）',
        inputSchema: { type: 'object', properties: { loan_id: { type: 'number' } }, required: ['loan_id'] }
      },
      {
        name: 'record_fixed_asset_loan_payment',
        description: '记录贷款还款，月供自动拆成「本金转账（减少负债，不计消费）」和「利息支出（计入支出）」。可分别传 principal/interest；都不传时按年利率估算当月利息并拆分。',
        inputSchema: {
          type: 'object',
          properties: {
            loan_id: { type: 'number', description: '贷款 ID' },
            amount: { type: 'number', description: '总还款金额（本金 + 利息）' },
            principal: { type: 'number', description: '本金部分；省略则用总额减利息' },
            interest: { type: 'number', description: '利息部分；省略则用总额减本金' },
            date: { type: 'string', description: '还款日期 YYYY-MM-DD' },
            account_id: { type: 'number', description: '还款扣款账户 ID（银行卡/支付账户等）' },
            interest_category: { type: 'string', description: '利息计入的支出分类，默认「其他」' },
            note: { type: 'string' }
          },
          required: ['loan_id', 'amount', 'account_id']
        }
      },
      {
        name: 'delete_fixed_asset_loan_payment',
        description: '删除一笔贷款还款记录，并回滚本金转账与利息支出流水',
        inputSchema: { type: 'object', properties: { payment_id: { type: 'number' } }, required: ['payment_id'] }
      }
    ]
  }

  formatCalendarEvent(event, calendars = []) {
    const calendarName = calendars.find(item => item.id === event.calendar_id)?.name || ''
    const range = event.end_date !== event.start_date
      ? `${event.start_date} 至 ${event.end_date}`
      : event.start_date
    const time = event.all_day ? '全天' : `${event.start_time || ''}-${event.end_time || ''}`
    const recurrence = event.recurrence_type && event.recurrence_type !== 'none'
      ? ` | 重复: ${event.recurrence_type}${event.recurrence_value ? ` ${event.recurrence_value}` : ''}${event.recurrence_end_date ? ` 至 ${event.recurrence_end_date}` : ''}`
      : ''
    return `ID: ${event.id} | ${range} | ${time} | ${event.title} | 标签: ${calendarName}${event.location ? ` | 地点: ${event.location}` : ''}${event.notes ? ` | 备注: ${event.notes}` : ''}${recurrence}`
  }

  formatReminderLine(item) {
    const meta = []
    if (item.list_name) meta.push(`列表:${item.list_name}`)
    if (item.section_name) meta.push(`分区:${item.section_name}`)
    if (item.is_flagged) meta.push('旗标')
    if (item.priority && item.priority !== '无') meta.push(item.priority)
    if (item.tags) meta.push(item.tags)
    const due = item.date ? `${item.date}${item.due_time ? ` ${item.due_time}` : ''}` : '无日期'
    const recurrence = item.recurrence_type && item.recurrence_type !== 'none'
      ? ` | 重复:${item.recurrence_type}${item.recurrence_value ? ` ${item.recurrence_value}` : ''}`
      : ''
    const notes = item.notes ? ` | 备注: ${String(item.notes).replace(/\n/g, ' ').slice(0, 80)}` : ''
    return `[${item.is_completed ? 'x' : ' '}] ID:${item.id} | ${item.title} | ${due}${meta.length ? ` | ${meta.join(' | ')}` : ''}${notes}${recurrence}`
  }

  resolveFinanceAccount(data, id, name) {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const acct = data.accounts.find(a => a.id === Number(id))
      if (!acct) throw new Error(`账户ID ${id} 不存在`)
      return acct
    }
    const label = String(name || '').trim()
    if (!label) throw new Error('请提供账户名称或账户ID')
    const acct = data.accounts.find(a => a.name === label)
    if (!acct) throw new Error(`账户「${label}」不存在`)
    return acct
  }

  resolveInvestmentAccount(data, id, name) {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const acct = data.accounts.find(a => a.id === Number(id))
      if (!acct) throw new Error(`账户ID ${id} 不存在`)
      if (acct.type !== 'invest') throw new Error(`账户「${acct.name}」不是投资账户`)
      return acct
    }
    const label = String(name || '').trim()
    if (!label) throw new Error('请提供投资账户名称或账户ID')
    const acct = data.accounts.find(a => a.name === label)
    if (!acct) throw new Error(`账户「${label}」不存在`)
    if (acct.type !== 'invest') throw new Error(`账户「${label}」不是投资账户`)
    return acct
  }

  resolveInvestmentCashAccount(data, id, name) {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const acct = data.accounts.find(a => a.id === Number(id))
      if (!acct) throw new Error(`账户ID ${id} 不存在`)
      return acct
    }
    const label = String(name || '').trim()
    if (!label) return null
    const acct = data.accounts.find(a => a.name === label)
    if (!acct) throw new Error(`账户「${label}」不存在`)
    return acct
  }

  resolveInvestmentHolding(data, { id, code, name } = {}) {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const h = data.holdings.find(x => x.id === Number(id))
      if (!h) throw new Error(`持仓ID ${id} 不存在`)
      return h
    }
    if (code !== undefined && code !== null && String(code).trim() !== '') {
      const c = String(code).trim()
      const matches = data.holdings.filter(h => String(h.code || '').trim() === c)
      if (matches.length === 1) return matches[0]
      if (!matches.length) throw new Error(`代码「${c}」没有对应持仓`)
      throw new Error(`代码「${c}」对应多只持仓，请改传 holding_id`)
    }
    if (name !== undefined && name !== null && String(name).trim() !== '') {
      const n = String(name).trim()
      const matches = data.holdings.filter(h => h.name === n)
      if (matches.length === 1) return matches[0]
      if (!matches.length) throw new Error(`持仓「${n}」不存在`)
      throw new Error(`名称「${n}」对应多只持仓，请改传 holding_id`)
    }
    return null
  }

  formatInvestmentHoldingLine(h) {
    const pnlRate = h.pnlRate == null ? '-' : `${h.pnlRate >= 0 ? '+' : ''}${h.pnlRate.toFixed(2)}%`
    return `ID:${h.id} | ${h.name}${h.code ? `(${h.code})` : ''} | ${h.assetClass} | 账户:${h.accountName} | 份额:${h.shares} | 净值:${h.nav} | 成本:¥${(Number(h.cost) || 0).toFixed(2)} | 市值:¥${(Number(h.value) || 0).toFixed(2)} | 浮动盈亏:${h.pnl >= 0 ? '+' : ''}¥${(Number(h.pnl) || 0).toFixed(2)} (${pnlRate}) | 净值更新:${h.navUpdatedAt || '-'}${h.note ? ` | ${h.note}` : ''}`
  }

  formatFixedAssetLine(a) {
    const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
    const rate = a.valuationChangeRate == null ? '-' : `${a.valuationChangeRate >= 0 ? '+' : ''}${a.valuationChangeRate.toFixed(2)}%`
    const status = a.status === 'active' ? '使用中' : '已处置'
    if (a.status !== 'active') {
      return `ID:${a.id} | ${a.name} | ${a.category} · ${a.usage} | ${status} | 购置 ${a.purchaseDate || '-'} | 成本 ${fmt(a.purchaseCost)} | 处置日 ${String(a.disposedAt || '').slice(0, 10) || '-'} | 作价 ${fmt(a.disposalProceeds)} | 处置损益 ${a.disposalGainLoss >= 0 ? '+' : ''}${fmt(a.disposalGainLoss)}${a.disposalNote ? ` | ${a.disposalNote}` : ''}`
    }
    return `ID:${a.id} | ${a.name} | ${a.category} · ${a.usage} | ${status} | 当前估值 ${fmt(a.currentValue)} | 购置成本 ${fmt(a.purchaseCost)} | 估值变动 ${a.valuationChange >= 0 ? '+' : ''}${fmt(a.valuationChange)} (${rate}) | 购置日 ${a.purchaseDate || '-'} | 关联账户:${a.accountName}${a.note ? ` | ${a.note}` : ''}`
  }

  formatFixedLoanLine(l) {
    const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
    return `ID:${l.id} | ${l.name} | 负债账户:${l.accountName} | 未偿本金 ${fmt(l.outstanding)} / 原始本金 ${fmt(l.principal)} | 年利率 ${l.annualRate ? `${l.annualRate}%` : '-'} | 期限 ${l.termMonths ? `${l.termMonths}个月` : '-'} | 起始 ${l.startDate || '-'} | 关联资产:${l.assetName || '-'} | 状态:${l.status === 'closed' || l.outstanding <= 0.005 ? '已结清' : '还款中'}${l.note ? ` | ${l.note}` : ''}`
  }

  formatInvestmentTradeLine(t) {
    const sharePart = t.shares ? ` | 份额:${t.shares} | 净值:${t.nav}` : ''
    const feePart = t.fee ? ` | 费用:¥${t.fee.toFixed(2)}` : ''
    const realizedPart = t.type === 'sell' || t.type === 'dividend' || t.type === 'fee'
      ? ` | 已实现:${t.realizedPnl >= 0 ? '+' : ''}¥${t.realizedPnl.toFixed(2)}` : ''
    return `ID:${t.id} | ${t.date} | ${INVEST_TRADE_TYPE_LABELS[t.type] || t.type} | ${t.holdingName || '-'} | 账户:${t.accountName || '-'}${sharePart} | 金额:¥${(Number(t.amount) || 0).toFixed(2)}${feePart}${realizedPart}${t.cashAccountName ? ` | 资金账户:${t.cashAccountName}` : ''}${t.note ? ` | ${t.note}` : ''}`
  }

  resolveFinanceTagIds(data, tags) {
    const arr = Array.isArray(tags)
      ? tags
      : String(tags === undefined || tags === null ? '' : tags).split(/[,，\n]/).map(x => x.trim()).filter(Boolean)
    const ids = []
    for (const raw of arr) {
      if (raw === null || raw === undefined) continue
      const text = String(raw).trim()
      if (!text) continue
      const tag = (/^\d+$/.test(text) && data.tags.find(t => t.id === Number(text))) || data.tags.find(t => t.name === text)
      if (!tag) throw new Error(`标签「${text}」不存在`)
      if (!ids.includes(tag.id)) ids.push(tag.id)
    }
    return ids
  }

  formatFinanceTransactionLine(t, data) {
    const acct = id => data.accounts.find(a => a.id === id)?.name || `账户#${id}`
    const tags = (t.tags || []).map(id => data.tags.find(tag => tag.id === id)?.name).filter(Boolean)
    const parts = [
      `ID:${t.id}`,
      `${t.date}${t.time ? ` ${t.time}` : ''}`,
      FIN_TX_TYPE_LABELS[t.type] || t.type,
      t.category || '-',
      `¥${(Number(t.amount) || 0).toFixed(2)}`,
      t.desc || ''
    ]
    if (t.type === 'transfer') parts.push(`${acct(t.accountId)} → ${acct(t.toAccountId)}`)
    else parts.push(`账户:${acct(t.accountId)}`)
    if (tags.length) parts.push(`标签:${tags.join(',')}`)
    if (t.note) parts.push(`备注:${t.note}`)
    return parts.join(' | ')
  }

  buildFinanceSummary(data, args = {}) {
    const now = new Date()
    const pad = n => String(n).padStart(2, '0')
    const currentMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
    const month = args.month ? String(args.month) : (!args.year ? currentMonth : null)
    const year = args.year ? String(args.year) : null
    const excludedAcctIds = new Set(data.accounts.filter(a => ['invest', 'fixed', 'loan'].includes(a.type)).map(a => a.id))
    let rows = data.transactions.filter(t =>
      t.category !== '投资' && t.category !== '投资收入' && t.category !== '资产折旧' &&
      !excludedAcctIds.has(t.accountId) && !excludedAcctIds.has(t.toAccountId)
    )
    if (month) rows = rows.filter(t => String(t.date || '').startsWith(month))
    else if (year) rows = rows.filter(t => String(t.date || '').startsWith(year))

    const aggregate = (list) => {
      let income = 0, expense = 0, transfer = 0, incomeCount = 0, expenseCount = 0
      const expByCat = new Map()
      const incByCat = new Map()
      for (const t of list) {
        const amt = Number(t.amount) || 0
        if (t.type === 'income') {
          income += amt; incomeCount++
          const k = t.category || '其他收入'
          incByCat.set(k, (incByCat.get(k) || 0) + amt)
        } else if (t.type === 'expense') {
          expense += amt; expenseCount++
          const k = t.category || '其他'
          expByCat.set(k, (expByCat.get(k) || 0) + amt)
        } else if (t.type === 'transfer') {
          transfer += amt
        }
      }
      const sortMap = m => [...m.entries()].sort((a, b) => b[1] - a[1])
      return { income, expense, transfer, incomeCount, expenseCount, net: income - expense, expByCat: sortMap(expByCat), incByCat: sortMap(incByCat) }
    }

    const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
    let statsRules = []
    try { statsRules = this.dbService.listFinanceRules({ scope: 'stats' }) } catch { statsRules = [] }
    const consumedExcludes = new Set(statsRules.filter(r => r.action === 'exclude_from_consumption').map(r => r.pattern))
    const consumptionOf = list => list
      .filter(t => t.type === 'expense' && !consumedExcludes.has(t.category))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
    const excludeLabel = consumedExcludes.size ? [...consumedExcludes].join('、') : '一次性调整'
    const lines = []
    if (month) {
      const s = aggregate(rows)
      const consumption = consumptionOf(rows)
      lines.push(`${month} 财务汇总`)
      lines.push(`收入合计: ${fmt(s.income)}（${s.incomeCount} 笔）`)
      lines.push(`支出合计: ${fmt(s.expense)}（${s.expenseCount} 笔）`)
      lines.push(`消费（不含${excludeLabel}）: ${fmt(consumption)}`)
      lines.push(`账面调整: ${fmt(s.expense - consumption)}`)
      lines.push(`结余: ${fmt(s.net)}`)
      lines.push(`支出构成: ${s.expByCat.length ? s.expByCat.map(([k, v]) => `${k} ${fmt(v)}`).join('、') : '无'}`)
      lines.push(`收入构成: ${s.incByCat.length ? s.incByCat.map(([k, v]) => `${k} ${fmt(v)}`).join('、') : '无'}`)
    } else {
      const s = aggregate(rows)
      const consumption = consumptionOf(rows)
      lines.push(`${year} 年度财务汇总`)
      lines.push(`收入合计: ${fmt(s.income)}（${s.incomeCount} 笔）`)
      lines.push(`支出合计: ${fmt(s.expense)}（${s.expenseCount} 笔）`)
      lines.push(`消费（不含${excludeLabel}）: ${fmt(consumption)}`)
      lines.push(`账面调整: ${fmt(s.expense - consumption)}`)
      lines.push(`结余: ${fmt(s.net)}`)
      const byMonth = new Map()
      for (const t of rows) {
        if (t.type !== 'income' && t.type !== 'expense') continue
        const key = String(t.date || '').slice(0, 7)
        if (!byMonth.has(key)) byMonth.set(key, { inc: 0, exp: 0 })
        const m = byMonth.get(key)
        if (t.type === 'income') m.inc += Number(t.amount) || 0
        else m.exp += Number(t.amount) || 0
      }
      lines.push('按月明细:')
      for (const key of [...byMonth.keys()].sort()) {
        const m = byMonth.get(key)
        lines.push(`  ${key} | 收入 ${fmt(m.inc)} | 支出 ${fmt(m.exp)} | 结余 ${fmt(m.inc - m.exp)}`)
      }
      lines.push(`支出构成: ${s.expByCat.length ? s.expByCat.map(([k, v]) => `${k} ${fmt(v)}`).join('、') : '无'}`)
      lines.push(`收入构成: ${s.incByCat.length ? s.incByCat.map(([k, v]) => `${k} ${fmt(v)}`).join('、') : '无'}`)
    }
    lines.push('')
    lines.push('账户余额:')
    if (!data.accounts.length) lines.push('  暂无账户')
    else for (const a of data.accounts) {
      lines.push(`  ID:${a.id} | ${a.name} | ${FIN_ACCOUNT_TYPE_LABELS[a.type] || a.type} | ${fmt(a.balance)}${a.note ? ` | ${a.note}` : ''}`)
    }
    return lines.join('\n')
  }

  async executeTool(name, args) {
    switch (name) {
      case 'list_projects': {
        const projects = this.dbService.getAllProjects()
        if (projects.length === 0) {
          return '暂无项目'
        }
        return projects.map(p =>
          `ID: ${p.id} | 名称: ${p.name} | 状态: ${p.status} | 优先级: ${p.priority} | 任务数: ${p.task_count || 0}`
        ).join('\n')
      }

      case 'get_project': {
        const project = this.dbService.getProjectById(args.project_id)
        if (!project) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        let result = `项目详情:\n` +
          `ID: ${project.id}\n` +
          `名称: ${project.name}\n` +
          `描述: ${project.description || '无'}\n` +
          `状态: ${project.status}\n` +
          `优先级: ${project.priority}\n` +
          `概况: ${project.overview || '无'}\n` +
          `进展: ${project.progress || '无'}\n` +
          `创建时间: ${project.created_at}\n`
        if (project.tasks && project.tasks.length > 0) {
          result += `\n任务列表 (${project.tasks.length}个):\n` +
            project.tasks.map(t =>
              `  - [${t.status}] ${t.name} (ID: ${t.id}, 优先级: ${t.priority})`
            ).join('\n')
        } else {
          result += '\n暂无任务'
        }
        return result
      }

      case 'create_project': {
        const result = this.dbService.createProject({
          name: args.name,
          description: args.description || '',
          status: args.status || '未开始',
          priority: args.priority || '中'
        })
        return `成功创建项目: ${result.name} (ID: ${result.id})`
      }

      case 'update_project': {
        const existing = this.dbService.getProjectById(args.project_id)
        if (!existing) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        const updateData = {}
        if (args.name !== undefined) updateData.name = args.name
        if (args.description !== undefined) updateData.description = args.description
        if (args.status !== undefined) updateData.status = args.status
        if (args.priority !== undefined) updateData.priority = args.priority
        if (args.overview !== undefined) updateData.overview = args.overview
        if (args.progress !== undefined) updateData.progress = args.progress
        this.dbService.updateProject(args.project_id, updateData)
        return `成功更新项目 "${existing.name}"`
      }

      case 'delete_project': {
        const existing = this.dbService.getProjectById(args.project_id)
        if (!existing) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        this.dbService.deleteProject(args.project_id)
        return `成功删除项目 "${existing.name}"`
      }

      case 'list_tasks': {
        const tasks = this.dbService.getTasksByProjectId(args.project_id)
        if (tasks.length === 0) {
          return '该项目暂无任务'
        }
        return tasks.map(t =>
          `ID: ${t.id} | 名称: ${t.name} | 状态: ${t.status} | 优先级: ${t.priority} | 负责人: ${t.assignee || '未分配'}`
        ).join('\n')
      }

      case 'get_task': {
        const task = this.dbService.getTaskById(args.task_id)
        if (!task) {
          throw new Error(`任务ID ${args.task_id} 不存在`)
        }
        return `任务详情:\n` +
          `ID: ${task.id}\n` +
          `名称: ${task.name}\n` +
          `状态: ${task.status}\n` +
          `优先级: ${task.priority}\n` +
          `负责人: ${task.assignee || '未分配'}\n` +
          `截止日期: ${task.due_date || '未设置'}\n` +
          `项目ID: ${task.project_id}\n` +
          `创建时间: ${task.created_at || '未知'}`
      }

      case 'create_task': {
        const project = this.dbService.getProjectById(args.project_id)
        if (!project) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        const result = this.dbService.createTask({
          project_id: args.project_id,
          name: args.name,
          status: args.status || '待办',
          priority: args.priority || '中',
          due_date: args.due_date || null,
          assignee: args.assignee || '',
          description: args.description || '',
          tags: args.tags || ''
        })
        return `成功创建任务: ${result.name} (ID: ${result.id})`
      }

      case 'update_task': {
        const existing = this.dbService.getTaskById(args.task_id)
        if (!existing) {
          throw new Error(`任务ID ${args.task_id} 不存在`)
        }
        const updateData = {}
        if (args.name !== undefined) updateData.name = args.name
        if (args.status !== undefined) updateData.status = args.status
        if (args.priority !== undefined) updateData.priority = args.priority
        if (args.due_date !== undefined) updateData.due_date = args.due_date
        if (args.assignee !== undefined) updateData.assignee = args.assignee
        if (args.description !== undefined) updateData.description = args.description
        if (args.tags !== undefined) updateData.tags = args.tags
        this.dbService.updateTask(args.task_id, updateData)
        // §19：项目任务「未完成 → 已完成」跃迁发金币（状态值与渲染端 task-store 一致：'已完成'）
        if (updateData.status === '已完成' && existing.status !== '已完成') {
          return withBalatroReward(this.dbService, 'project_task', {}, `成功更新任务 "${existing.name}"`)
        }
        return `成功更新任务 "${existing.name}"`
      }

      case 'delete_task': {
        const existing = this.dbService.getTaskById(args.task_id)
        if (!existing) {
          throw new Error(`任务ID ${args.task_id} 不存在`)
        }
        this.dbService.deleteTask(args.task_id)
        return `成功删除任务 "${existing.name}"`
      }

      case 'get_daily_tasks': {
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const day = String(now.getDate()).padStart(2, '0')
        const localToday = `${year}-${month}-${day}`
        const date = args.date || localToday
        const tasks = this.dbService.getDailyTasksByDate(date)
        if (tasks.length === 0) {
          return `${date} 暂无每日任务`
        }
        const formatTask = (t) => {
          const badges = []
          if (t.priority) badges.push(t.priority)
          if (t.project_name) badges.push(`项目:${t.project_name}`)
          else if (t.project_id) badges.push(`项目#${t.project_id}`)
          if (t.tags) badges.push(t.tags)
          if (t.is_pinned) badges.push('置顶')
          const badgeStr = badges.length ? ` [${badges.join(', ')}]` : ''
          return `[${t.is_completed ? 'x' : ' '}] ${t.title}${badgeStr} (ID: ${t.id})`
        }
        return `每日任务 (${date}):\n` + tasks.map(formatTask).join('\n')
      }

      case 'create_daily_task': {
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const day = String(now.getDate()).padStart(2, '0')
        const localToday = `${year}-${month}-${day}`
        const date = args.date || localToday
        const result = this.dbService.createDailyTask({
          title: args.title,
          date: date,
          is_completed: false,
          priority: args.priority,
          tags: args.tags,
          notes: args.notes,
          is_pinned: args.is_pinned,
          project_id: args.project_id
        })
        const projectNote = result.project_name ? `，关联项目「${result.project_name}」` : ''
        return `成功创建每日任务: ${result.title} (ID: ${result.id})${projectNote}`
      }

      case 'update_daily_task': {
        const existing = this.dbService.getDailyTaskById(args.task_id)
        if (!existing) {
          throw new Error(`每日任务ID ${args.task_id} 不存在`)
        }
        const updateData = {}
        if (args.title !== undefined) updateData.title = args.title
        if (args.date !== undefined) updateData.date = args.date
        if (args.priority !== undefined) updateData.priority = args.priority
        if (args.tags !== undefined) updateData.tags = args.tags
        if (args.notes !== undefined) updateData.notes = args.notes
        if (args.is_pinned !== undefined) updateData.is_pinned = args.is_pinned
        if (args.is_completed !== undefined) updateData.is_completed = args.is_completed
        if (args.project_id !== undefined) updateData.project_id = args.project_id
        const updated = this.dbService.updateDailyTask(args.task_id, updateData)
        const projectNote = args.project_id === undefined
          ? ''
          : (updated?.project_name ? `，关联项目「${updated.project_name}」` : '，已解除项目关联')
        // §19：仅「未完成 → 完成」跃迁发金币
        if (updateData.is_completed && !existing.is_completed) {
          return withBalatroReward(this.dbService, 'task', {}, `成功更新每日任务${projectNote}`)
        }
        return `成功更新每日任务${projectNote}`
      }

      case 'update_daily_task_status': {
        const before = this.dbService.getDailyTaskById(args.task_id)
        this.dbService.toggleDailyTaskComplete(args.task_id, args.is_completed)
        const msg = `每日任务已标记为${args.is_completed ? '已完成' : '未完成'}`
        // §19：仅「未完成 → 完成」跃迁发金币（与渲染端 reminder-store 语义一致）
        if (args.is_completed && before && !before.is_completed) {
          return withBalatroReward(this.dbService, 'task', {}, msg)
        }
        return msg
      }

      case 'delete_daily_task': {
        const existing = this.dbService.getDailyTaskById(args.task_id)
        if (!existing) {
          throw new Error(`每日任务ID ${args.task_id} 不存在`)
        }
        this.dbService.deleteDailyTask(args.task_id)
        return `成功删除每日任务 "${existing.title}"`
      }

      case 'list_daily_subtasks': {
        const existing = this.dbService.getDailyTaskById(args.task_id)
        if (!existing) {
          throw new Error(`每日任务ID ${args.task_id} 不存在`)
        }
        const subtasks = this.dbService.getDailySubtasks(args.task_id)
        if (subtasks.length === 0) {
          return '暂无子任务'
        }
        return `子任务列表:\n` +
          subtasks.map(s =>
            `[${s.is_completed ? 'x' : ' '}] ${s.title} (ID: ${s.id})`
          ).join('\n')
      }

      case 'create_daily_subtask': {
        const existing = this.dbService.getDailyTaskById(args.task_id)
        if (!existing) {
          throw new Error(`每日任务ID ${args.task_id} 不存在`)
        }
        const result = this.dbService.createDailySubtask(args.task_id, { title: args.title })
        return `成功创建子任务: ${result.title} (ID: ${result.id})`
      }

      case 'update_daily_subtask': {
        const existing = this.dbService.getDailySubtaskById(args.subtask_id)
        if (!existing) {
          throw new Error(`子任务ID ${args.subtask_id} 不存在`)
        }
        const updateData = {}
        if (args.title !== undefined) updateData.title = args.title
        if (args.is_completed !== undefined) updateData.is_completed = args.is_completed
        this.dbService.updateDailySubtask(args.subtask_id, updateData)
        return `成功更新子任务`
      }

      case 'delete_daily_subtask': {
        const existing = this.dbService.getDailySubtaskById(args.subtask_id)
        if (!existing) {
          throw new Error(`子任务ID ${args.subtask_id} 不存在`)
        }
        this.dbService.deleteDailySubtask(args.subtask_id)
        return `成功删除子任务 "${existing.title}"`
      }

      // ===== 提醒事项（列表 / 分区 / 提醒 / 附件） =====

      case 'list_reminder_lists': {
        const lists = this.dbService.getReminderLists()
        if (!lists.length) return '暂无提醒列表'
        return lists.map(list =>
          `ID: ${list.id} | ${list.name} | 颜色: ${list.color || 'blue'} | 未完成: ${list.open_count || 0}${list.is_pinned ? ' | 置顶' : ''}`
        ).join('\n')
      }

      case 'create_reminder_list': {
        const list = this.dbService.createReminderList({
          name: args.name,
          color: args.color,
          icon: args.icon,
          kind: args.kind
        })
        return `成功创建提醒列表: ${list.name} (ID: ${list.id})`
      }

      case 'update_reminder_list': {
        const existing = this.dbService.getReminderListById(args.list_id)
        if (!existing) throw new Error(`提醒列表ID ${args.list_id} 不存在`)
        const updated = this.dbService.updateReminderList(args.list_id, {
          name: args.name,
          color: args.color,
          icon: args.icon,
          is_pinned: args.is_pinned,
          sort_order: args.sort_order
        })
        return `成功更新提醒列表: ${updated.name} (ID: ${updated.id})`
      }

      case 'delete_reminder_list': {
        const existing = this.dbService.getReminderListById(args.list_id)
        if (!existing) throw new Error(`提醒列表ID ${args.list_id} 不存在`)
        const result = this.dbService.deleteReminderList(args.list_id)
        return `成功删除提醒列表 "${existing.name}"${result?.moved ? `，${result.moved} 条提醒已移到最近删除` : ''}`
      }

      case 'reorder_reminder_lists': {
        this.dbService.reorderReminderLists(args.list_ids)
        return `成功重排 ${args.list_ids.length} 个提醒列表`
      }

      case 'list_reminder_sections': {
        const sections = this.dbService.getReminderSections(args.list_id || null)
        if (!sections.length) return '暂无提醒分区'
        const lists = new Map(this.dbService.getReminderLists().map(list => [list.id, list.name]))
        return sections.map(section =>
          `ID: ${section.id} | ${section.name} | 列表: ${lists.get(section.list_id) || section.list_id}${section.is_collapsed ? ' | 折叠' : ''}`
        ).join('\n')
      }

      case 'create_reminder_section': {
        const list = this.dbService.getReminderListById(args.list_id)
        if (!list) throw new Error(`提醒列表ID ${args.list_id} 不存在`)
        const section = this.dbService.createReminderSection(args.list_id, { name: args.name })
        return `成功创建分区: ${section.name} (ID: ${section.id})`
      }

      case 'update_reminder_section': {
        const existing = this.dbService.getReminderSectionById(args.section_id)
        if (!existing) throw new Error(`分区ID ${args.section_id} 不存在`)
        const updated = this.dbService.updateReminderSection(args.section_id, {
          name: args.name,
          is_collapsed: args.is_collapsed
        })
        return `成功更新分区: ${updated.name} (ID: ${updated.id})`
      }

      case 'delete_reminder_section': {
        const existing = this.dbService.getReminderSectionById(args.section_id)
        if (!existing) throw new Error(`分区ID ${args.section_id} 不存在`)
        const result = this.dbService.deleteReminderSection(args.section_id)
        const ids = result?.reminderIds || []
        return `成功删除分区 "${existing.name}"${ids.length ? `，${ids.length} 条提醒已回到未分区（提醒ID: ${ids.join(',')}）` : ''}`
      }

      case 'restore_reminder_section': {
        const restored = this.dbService.restoreReminderSection(args.section_id, args.reminder_ids || [])
        if (!restored) throw new Error('分区不存在或已永久删除')
        return `成功恢复分区 "${restored.name}" (ID: ${restored.id})`
      }

      case 'list_reminders': {
        let items = this.dbService.getAllReminders()
        if (args.list_id !== undefined) items = items.filter(item => item.list_id === Number(args.list_id))
        if (args.completed !== undefined) items = items.filter(item => Boolean(item.is_completed) === Boolean(args.completed))
        if (args.flagged !== undefined) items = items.filter(item => Boolean(item.is_flagged) === Boolean(args.flagged))
        if (args.date_from) items = items.filter(item => item.date && item.date >= args.date_from)
        if (args.date_to) items = items.filter(item => item.date && item.date <= args.date_to)
        if (args.query) {
          const query = String(args.query).toLowerCase()
          items = items.filter(item => [item.title, item.notes, item.tags].some(value => String(value || '').toLowerCase().includes(query)))
        }
        if (!items.length) return '没有符合条件的提醒'
        const limit = Math.max(1, Math.min(Number(args.limit) || 200, 500))
        const shown = items.slice(0, limit)
        return `提醒事项 (${shown.length}/${items.length}, 未完成 ${items.filter(item => !item.is_completed).length}):\n` +
          shown.map(item => this.formatReminderLine(item)).join('\n')
      }

      case 'get_reminder': {
        const reminder = this.dbService.getReminderById(args.reminder_id)
        if (!reminder) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        const subtasks = this.dbService.getDailySubtasks(args.reminder_id)
        const attachments = this.dbService.getReminderAttachments(args.reminder_id)
        const lines = [
          `ID: ${reminder.id}`,
          `标题: ${reminder.title}`,
          `列表: ${reminder.list_name || '无'} (${reminder.list_id || '-'})`,
          `分区: ${reminder.section_name || '无'}`,
          `项目: ${reminder.project_id ? (this.dbService.getProjectById(reminder.project_id)?.name || `#${reminder.project_id}`) : '无'}`,
          `日期: ${reminder.date || '无'}${reminder.due_time ? ` ${reminder.due_time}` : ''}`,
          `提醒时间: ${reminder.remind_time || '无'}`,
          `优先级: ${reminder.priority || '无'}`,
          `旗标: ${reminder.is_flagged ? '是' : '否'}`,
          `完成: ${reminder.is_completed ? '是' : '否'}${reminder.completed_at ? ` (${reminder.completed_at})` : ''}`,
          `标签: ${reminder.tags || '无'}`,
          `链接: ${reminder.url || '无'}`,
          `重复: ${reminder.recurrence_type || 'none'}${reminder.recurrence_value ? ` ${reminder.recurrence_value}` : ''}${reminder.recurrence_end_date ? ` 至 ${reminder.recurrence_end_date}` : ''}`,
          `备注: ${reminder.notes || '无'}`,
          `创建: ${reminder.created_at}`,
          `更新: ${reminder.updated_at}`
        ]
        if (subtasks.length) {
          lines.push('子任务:', ...subtasks.map(subtask => `  [${subtask.is_completed ? 'x' : ' '}] ${subtask.title} (ID: ${subtask.id})`))
        }
        if (attachments.length) {
          lines.push('附件:', ...attachments.map(file => `  ${file.original_filename} (ID: ${file.id})`))
        }
        return lines.join('\n')
      }

      case 'create_reminder': {
        const payload = { title: args.title }
        for (const key of ['list_id', 'section_id', 'project_id', 'date', 'due_time', 'remind_time', 'priority', 'is_flagged', 'tags', 'notes', 'url', 'recurrence_type', 'recurrence_value', 'recurrence_end_date', 'repeat_from_completion']) {
          if (args[key] !== undefined) payload[key] = args[key]
        }
        const created = this.dbService.createReminder(payload)
        return `成功创建提醒: ${created.title} (ID: ${created.id}, 列表: ${created.list_name || '默认'})`
      }

      case 'update_reminder': {
        const existing = this.dbService.getReminderById(args.reminder_id)
        if (!existing) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        const patch = {}
        for (const key of ['title', 'list_id', 'section_id', 'project_id', 'date', 'due_time', 'remind_time', 'priority', 'is_flagged', 'tags', 'notes', 'url', 'recurrence_type', 'recurrence_value', 'recurrence_end_date', 'repeat_from_completion']) {
          if (args[key] !== undefined) patch[key] = args[key]
        }
        if (Object.keys(patch).length) this.dbService.updateReminder(args.reminder_id, patch)
        let result = this.dbService.getReminderById(args.reminder_id)
        let next = null
        if (args.is_completed !== undefined) {
          const toggle = this.dbService.toggleReminderComplete(args.reminder_id, args.is_completed)
          result = toggle?.reminder || result
          next = toggle?.next || null
        }
        let message = `成功更新提醒: ${result.title} (ID: ${result.id})`
        if (next) message += `\n已生成下一次提醒: ${next.title} (ID: ${next.id}, ${next.date || '无日期'})`
        if (args.is_completed === true && !existing.is_completed) {
          message = withBalatroReward(this.dbService, 'task', {}, message)
        }
        return message
      }

      case 'complete_reminder': {
        const existing = this.dbService.getReminderById(args.reminder_id)
        if (!existing) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        const target = args.is_completed !== false
        const result = this.dbService.toggleReminderComplete(args.reminder_id, target)
        if (!result?.reminder) throw new Error('更新完成状态失败')
        let message = `提醒 "${result.reminder.title}" 已标记为${target ? '已完成' : '未完成'}`
        if (result.next) message += `\n已生成下一次提醒: ${result.next.title} (ID: ${result.next.id}, ${result.next.date || '无日期'})`
        if (target && !existing.is_completed) {
          message = withBalatroReward(this.dbService, 'task', {}, message)
        }
        return message
      }

      case 'delete_reminder': {
        const existing = this.dbService.getReminderById(args.reminder_id)
        if (!existing) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        this.dbService.deleteReminder(args.reminder_id)
        return `成功删除提醒 "${existing.title}"，已移入最近删除，可用 restore_reminder 恢复`
      }

      case 'restore_reminder': {
        const result = this.dbService.restoreReminders([args.reminder_id])
        if (!result?.restored) throw new Error('恢复失败，提醒可能不在最近删除中')
        return `成功恢复 ${result.restored} 条提醒`
      }

      case 'purge_reminder': {
        const existing = this.dbService.getReminderById(args.reminder_id)
        if (existing) {
          this.dbService.purgeReminder(args.reminder_id)
          return `已永久删除提醒 "${existing.title}"`
        }
        this.dbService.purgeReminder(args.reminder_id)
        return `已永久删除提醒ID ${args.reminder_id}`
      }

      case 'list_recently_deleted_reminders': {
        const limit = Math.max(1, Math.min(Number(args.limit) || 50, 300))
        const items = this.dbService.getRecentlyDeletedReminders(limit)
        if (!items.length) return '最近删除为空'
        return `最近删除 (${items.length}):\n` + items.map(item =>
          `ID:${item.id} | ${item.title} | 删除于: ${item.deleted_at || '-'}${item.list_name ? ` | 列表:${item.list_name}` : ''}`
        ).join('\n')
      }

      case 'move_reminders': {
        this.dbService.moveRemindersToList(args.reminder_ids, args.list_id, args.section_id ?? null)
        return `成功移动 ${args.reminder_ids.length} 条提醒`
      }

      case 'duplicate_reminder': {
        const created = this.dbService.duplicateReminder(args.reminder_id)
        if (!created) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        return `成功复制提醒: ${created.title} (新ID: ${created.id})`
      }

      case 'clear_completed_reminders': {
        const result = this.dbService.clearCompletedReminders(args.list_id || null, args.before || null)
        return `已清理 ${result.ids?.length || 0} 条已完成提醒（移入最近删除）`
      }

      case 'reorder_reminders': {
        this.dbService.reorderReminders(args.reminder_ids, args.section_id)
        return `成功重排 ${args.reminder_ids.length} 条提醒`
      }

      case 'list_reminder_attachments': {
        const attachments = this.dbService.getReminderAttachments(args.reminder_id)
        if (!attachments.length) return '该提醒暂无附件'
        return attachments.map(file =>
          `ID: ${file.id} | ${file.original_filename} | ${file.file_size || 0} B | ${file.mime_type || ''}`
        ).join('\n')
      }

      case 'add_reminder_attachment': {
        const reminder = this.dbService.getReminderById(args.reminder_id)
        if (!reminder) throw new Error(`提醒ID ${args.reminder_id} 不存在`)
        const filePath = path.resolve(String(args.file_path || ''))
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          throw new Error(`文件不存在: ${filePath}`)
        }
        const stat = fs.statSync(filePath)
        if (stat.size > 50 * 1024 * 1024) throw new Error('附件不能超过 50MB')
        const attachment = this.dbService.addReminderAttachment(args.reminder_id, {
          name: path.basename(filePath),
          buffer: fs.readFileSync(filePath),
          mime_type: 'application/octet-stream'
        })
        return `成功添加附件: ${attachment.original_filename} (ID: ${attachment.id})`
      }

      case 'delete_reminder_attachment': {
        const existing = this.dbService.getReminderAttachmentById(args.attachment_id)
        if (!existing) throw new Error(`附件ID ${args.attachment_id} 不存在`)
        this.dbService.deleteReminderAttachment(args.attachment_id)
        return `成功删除附件 "${existing.original_filename}"`
      }

      case 'list_project_documents': {
        const project = this.dbService.getProjectById(args.project_id)
        if (!project) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        const documents = this.dbService.getDocumentsByProjectId(args.project_id)
        if (documents.length === 0) {
          return '该项目暂无附件'
        }
        return documents.map(d =>
          `ID: ${d.id} | ${d.original_filename} | 存储名: ${d.filename} | 大小: ${Math.round((d.file_size || 0) / 1024)}KB | 类型: ${d.mime_type || '未知'}`
        ).join('\n')
      }

      case 'create_document': {
        const project = this.dbService.getProjectById(args.project_id)
        if (!project) {
          throw new Error(`项目ID ${args.project_id} 不存在`)
        }
        const doc = this.dbService.createDocument({
          project_id: args.project_id,
          filename: args.filename,
          original_filename: args.original_filename,
          file_size: args.file_size || 0,
          mime_type: args.mime_type || ''
        })
        return `成功创建附件元数据: ${doc.original_filename} (ID: ${doc.id})`
      }

      case 'update_document': {
        const existing = this.dbService.getDocumentById(args.document_id)
        if (!existing) {
          throw new Error(`附件ID ${args.document_id} 不存在`)
        }
        const doc = this.dbService.updateDocument(args.document_id, {
          original_filename: args.original_filename,
          mime_type: args.mime_type,
          file_size: args.file_size,
          data_base64: args.data_base64
        })
        return `成功更新附件: ${doc.original_filename} (ID: ${doc.id})`
      }

      case 'delete_document': {
        const existing = this.dbService.getDocumentById(args.document_id)
        if (!existing) {
          throw new Error(`附件ID ${args.document_id} 不存在`)
        }
        this.dbService.deleteDocument(args.document_id)
        return `成功删除附件 "${existing.original_filename}"`
      }

      case 'get_statistics': {
        const days = args.days || 30
        const stats = this.dbService.getTaskCompletionStats(days)
        const avgTime = this.dbService.getAverageCompletionTime()
        const busiestDays = this.dbService.getBusiestDays(days)

        let result = `任务统计 (最近${days}天):\n`
        if (stats.length > 0) {
          const totalCompleted = stats.reduce((sum, s) => sum + s.count, 0)
          result += `完成总数: ${totalCompleted} 个任务\n`
        } else {
          result += '暂无完成数据\n'
        }

        if (avgTime > 0) {
          result += `平均完成时间: ${Math.round(avgTime)} 分钟\n`
        }

        if (busiestDays.length > 0) {
          result += `\n最忙的日子:\n`
          busiestDays.forEach(d => {
            result += `  ${d.completed_date}: ${d.count} 个任务\n`
          })
        }

        return result
      }

      // 习惯
      case 'list_habits': {
        const habits = this.dbService.getAllHabits()
        if (habits.length === 0) {
          return '暂无习惯'
        }
        return habits.map(h =>
          `ID: ${h.id} | 名称: ${h.name} | 图标: ${h.icon} | 颜色: ${h.color} | 打卡次数: ${h.checkin_count || 0}`
        ).join('\n')
      }

      case 'get_habit': {
        const habit = this.dbService.getHabitById(args.habit_id)
        if (!habit) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        const checkins = this.dbService.getHabitCheckins(args.habit_id)
        let result = `习惯详情:\n` +
          `ID: ${habit.id}\n` +
          `名称: ${habit.name}\n` +
          `图标: ${habit.icon}\n` +
          `颜色: ${habit.color}\n` +
          `总打卡次数: ${checkins.length}\n` +
          `状态: ${habit.is_archived ? '已归档' : '活跃'}\n`
        if (checkins.length > 0) {
          result += `\n最近打卡记录:\n` +
            checkins.slice(0, 10).map(c =>
              `  - ${c.checkin_date} | 等级 ${c.level}${c.note ? ` | ${c.note}` : ''}`
            ).join('\n')
        }
        return result
      }

      case 'create_habit': {
        const result = this.dbService.createHabit({
          name: args.name,
          color: args.color,
          icon: args.icon
        })
        return `成功创建习惯: ${result.name} (ID: ${result.id})`
      }

      case 'update_habit': {
        const existing = this.dbService.getHabitById(args.habit_id)
        if (!existing) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        const updateData = {}
        if (args.name !== undefined) updateData.name = args.name
        if (args.color !== undefined) updateData.color = args.color
        if (args.icon !== undefined) updateData.icon = args.icon
        this.dbService.updateHabit(args.habit_id, updateData)
        return `成功更新习惯 "${existing.name}"`
      }

      case 'delete_habit': {
        const existing = this.dbService.getHabitById(args.habit_id)
        if (!existing) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        this.dbService.deleteHabit(args.habit_id)
        return `成功删除习惯 "${existing.name}"`
      }

      case 'archive_habit': {
        const existing = this.dbService.getHabitById(args.habit_id)
        if (!existing) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        this.dbService.archiveHabit(args.habit_id, args.is_archived)
        return `习惯 "${existing.name}" 已${args.is_archived ? '归档' : '取消归档'}`
      }

      // 习惯打卡
      case 'list_habit_checkins': {
        const checkins = args.habit_id
          ? this.dbService.getHabitCheckins(args.habit_id, args.start_date, args.end_date)
          : this.dbService.getAllCheckins(args.start_date, args.end_date)
        if (checkins.length === 0) {
          return '暂无打卡记录'
        }
        return checkins.map(c =>
          `ID: ${c.id} | 习惯: ${c.habit_name} | 日期: ${c.checkin_date} | 等级: ${c.level}${c.note ? ` | 备注: ${c.note}` : ''}`
        ).join('\n')
      }

      case 'create_habit_checkin': {
        const habit = this.dbService.getHabitById(args.habit_id)
        if (!habit) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const day = String(now.getDate()).padStart(2, '0')
        const localToday = `${year}-${month}-${day}`
        const result = this.dbService.createHabitCheckin({
          habit_id: args.habit_id,
          checkin_date: args.checkin_date || localToday,
          level: args.level || 2,
          note: args.note || ''
        })
        return withBalatroReward(this.dbService, 'checkin',
          { habitId: args.habit_id, date: result.checkin_date },
          `成功为 "${habit.name}" 打卡: ${result.checkin_date} (等级 ${result.level})`)
      }

      case 'update_habit_checkin': {
        const existing = this.dbService.getHabitCheckinById(args.checkin_id)
        if (!existing) {
          throw new Error(`打卡ID ${args.checkin_id} 不存在`)
        }
        const updateData = {}
        if (args.level !== undefined) updateData.level = args.level
        if (args.note !== undefined) updateData.note = args.note
        this.dbService.updateHabitCheckin(args.checkin_id, updateData)
        return `成功更新打卡记录 (ID: ${args.checkin_id})`
      }

      case 'delete_habit_checkin': {
        const existing = this.dbService.getHabitCheckinById(args.checkin_id)
        if (!existing) {
          throw new Error(`打卡ID ${args.checkin_id} 不存在`)
        }
        this.dbService.deleteHabitCheckin(args.checkin_id)
        return `成功删除打卡记录 (ID: ${args.checkin_id})`
      }

      case 'checkin_today': {
        const habit = this.dbService.getHabitById(args.habit_id)
        if (!habit) {
          throw new Error(`习惯ID ${args.habit_id} 不存在`)
        }
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const day = String(now.getDate()).padStart(2, '0')
        const today = `${year}-${month}-${day}`
        const existing = this.dbService.getCheckinByDate(args.habit_id, today)
        if (existing) {
          this.dbService.updateHabitCheckin(existing.id, {
            level: args.level || existing.level,
            note: args.note !== undefined ? args.note : existing.note
          })
          return `更新 "${habit.name}" 今日打卡 (等级 ${args.level || existing.level})`
        }
        const result = this.dbService.createHabitCheckin({
          habit_id: args.habit_id,
          checkin_date: today,
          level: args.level || 2,
          note: args.note || ''
        })
        return withBalatroReward(this.dbService, 'checkin',
          { habitId: args.habit_id, date: today },
          `成功为 "${habit.name}" 今日打卡 (等级 ${result.level})`)
      }

      // 桌面便签
      case 'list_desktop_notes': {
        const notes = args.project_id
          ? this.dbService.getDesktopNotesByProject(args.project_id)
          : this.dbService.getDesktopNotes(args.category)
        if (notes.length === 0) {
          return '暂无便签'
        }
        return notes.map(n => {
          const content = n.content || ''
          let text = `ID: ${n.id} | ${n.title || '无标题'} | ${content.substring(0, 40)}${content.length > 40 ? '...' : ''}`
          if (n.category) text += ` | 分类: ${n.category}`
          if (n.linked_projects?.length) text += ` | 项目: ${n.linked_projects.map(p => `${p.name}(ID:${p.id})`).join(', ')}`
          if (n.is_pinned) text += ` [置顶]`
          return text
        }).join('\n')
      }

      case 'get_desktop_note': {
        const note = this.dbService.getDesktopNoteById(args.note_id)
        if (!note) {
          throw new Error(`便签ID ${args.note_id} 不存在`)
        }
        return `便签详情:\n` +
          `ID: ${note.id}\n` +
          `标题: ${note.title || '无标题'}\n` +
          `分类: ${note.category || '无'}\n` +
          `关联项目: ${note.linked_projects?.length ? note.linked_projects.map(p => `${p.name}(ID:${p.id})`).join(', ') : '无'}\n` +
          `置顶: ${note.is_pinned ? '是' : '否'}\n` +
          `更新时间: ${note.updated_at}\n` +
          `内容哈希: ${note.content_hash}\n` +
          `内容:\n${note.content}`
      }

      case 'create_desktop_note': {
        const result = this.dbService.createDesktopNote({
          title: args.title || '',
          content: args.content,
          category: args.category || '',
          project_ids: Array.isArray(args.project_ids) ? args.project_ids : []
        })
        return `成功创建便签: ${result.title || '无标题'} (ID: ${result.id})`
      }

      case 'update_desktop_note': {
        const existing = this.dbService.getDesktopNoteById(args.note_id)
        if (!existing) {
          throw new Error(`便签ID ${args.note_id} 不存在`)
        }
        const updateData = {}
        if (args.title !== undefined) updateData.title = args.title
        if (args.content !== undefined) updateData.content = args.content
        if (args.category !== undefined) updateData.category = args.category
        if (args.is_pinned !== undefined) updateData.is_pinned = args.is_pinned
        if (args.project_ids !== undefined) updateData.project_ids = args.project_ids
        this.dbService.updateDesktopNote(args.note_id, updateData)
        return `成功更新便签 (ID: ${args.note_id})`
      }

      case 'patch_desktop_note': {
        const noteId = Number(args.note_id)
        if (!Number.isInteger(noteId) || noteId <= 0) {
          throw new Error('note_id 必须是正整数')
        }
        if (typeof args.find !== 'string' || args.find.length === 0) {
          throw new Error('find 不能为空字符串')
        }
        if (typeof args.replace !== 'string') {
          throw new Error('replace 必须是字符串（删除片段时传空字符串）')
        }
        const occurrence = args.occurrence ?? undefined
        const replaceAll = args.replace_all ?? undefined
        const expectedHash = args.expected_content_hash ?? undefined
        const expectedUpdatedAt = args.expected_updated_at ?? undefined
        if (replaceAll !== undefined && typeof replaceAll !== 'boolean') {
          throw new Error('replace_all 必须是布尔值')
        }
        if (occurrence !== undefined) {
          if (!Number.isInteger(occurrence) || occurrence < 1) {
            throw new Error('occurrence 必须是从 1 开始的整数')
          }
          if (replaceAll === true) {
            throw new Error('occurrence 与 replace_all 互斥，只能指定一个')
          }
        }
        if (expectedHash !== undefined && typeof expectedHash !== 'string') {
          throw new Error('expected_content_hash 必须是字符串')
        }
        if (expectedUpdatedAt !== undefined && typeof expectedUpdatedAt !== 'string') {
          throw new Error('expected_updated_at 必须是字符串')
        }

        const result = this.dbService.patchDesktopNote(noteId, {
          find: args.find,
          replace: args.replace,
          occurrence,
          replace_all: replaceAll === true,
          expected_content_hash: expectedHash,
          expected_updated_at: expectedUpdatedAt
        })
        const note = result.note
        const content = note.content || ''
        const preview = content.slice(0, 60)
        return `成功替换 ${result.replaced} 处 (ID: ${noteId})\n` +
          `标题: ${note.title || '无标题'}\n` +
          `分类: ${note.category || '无'}\n` +
          `正文长度: ${content.length} 字符\n` +
          `更新时间: ${note.updated_at}\n` +
          `内容哈希: ${note.content_hash}\n` +
          `摘要: ${preview}${content.length > 60 ? '...' : ''}`
      }

      case 'delete_desktop_note': {
        const existing = this.dbService.getDesktopNoteById(args.note_id)
        if (!existing) {
          throw new Error(`便签ID ${args.note_id} 不存在`)
        }
        this.dbService.deleteDesktopNote(args.note_id)
        return `成功删除便签 (ID: ${args.note_id})`
      }

      // 分类
      case 'list_categories': {
        const categories = this.dbService.getAllCategories()
        if (categories.length === 0) {
          return '暂无分类'
        }
        return categories.map(c => c.name).join('\n')
      }

      case 'create_category': {
        const result = this.dbService.createCategory(args.name)
        if (!result.success) {
          throw new Error(result.error || '创建分类失败')
        }
        return `成功创建分类: ${result.name} (ID: ${result.id})`
      }

      case 'delete_category': {
        if (!args.name || typeof args.name !== 'string') {
          throw new Error('分类名称不能为空')
        }
        const existing = this.dbService.getAllCategories().find(c => c.name === args.name)
        if (!existing) {
          throw new Error(`分类 "${args.name}" 不存在`)
        }
        this.dbService.deleteCategory(args.name)
        return `成功删除分类 "${args.name}"`
      }

      // 日历
      case 'list_calendar_labels': {
        const calendars = this.dbService.getCalendarCalendars()
        if (!calendars.length) return '暂无日历标签'
        return calendars.map(calendar =>
          `ID: ${calendar.id} | ${calendar.name} | 颜色: ${calendar.color} | ${calendar.is_visible ? '显示' : '隐藏'}`
        ).join('\n')
      }

      case 'create_calendar_label': {
        const calendar = this.dbService.createCalendar({
          name: args.name,
          color: args.color,
          is_visible: args.is_visible,
          sort_order: args.sort_order
        })
        return `成功创建日历标签: ${calendar.name} (ID: ${calendar.id})`
      }

      case 'update_calendar_label': {
        const calendars = this.dbService.getCalendarCalendars()
        const existing = calendars.find(item => item.id === Number(args.calendar_id))
        if (!existing) throw new Error(`日历标签ID ${args.calendar_id} 不存在`)
        const updated = this.dbService.updateCalendar(args.calendar_id, {
          name: args.name,
          color: args.color,
          is_visible: args.is_visible,
          sort_order: args.sort_order
        })
        return `成功更新日历标签: ${updated.name} (ID: ${updated.id})`
      }

      case 'delete_calendar_label': {
        const calendars = this.dbService.getCalendarCalendars()
        const existing = calendars.find(item => item.id === Number(args.calendar_id))
        if (!existing) throw new Error(`日历标签ID ${args.calendar_id} 不存在`)
        this.dbService.deleteCalendar(args.calendar_id)
        return `成功删除日历标签 "${existing.name}"，其中的日程已移到「日程」`
      }

      case 'get_calendar_event': {
        const event = this.dbService.getCalendarEventById(args.event_id)
        if (!event) throw new Error(`日程ID ${args.event_id} 不存在`)
        return this.formatCalendarEvent(event, this.dbService.getCalendarCalendars())
      }

      case 'search_calendar_events': {
        const events = this.dbService.searchCalendarEvents(args.query)
        if (!events.length) return `没有找到匹配 "${args.query}" 的日程`
        const calendars = this.dbService.getCalendarCalendars()
        return events.map(event => this.formatCalendarEvent(event, calendars)).join('\n')
      }

      case 'list_calendar_events': {
        const data = this.dbService.getCalendarData(args.start_date, args.end_date)
        let events = data.events
        if (args.calendar) {
          const calendar = data.calendars.find(item => item.name === args.calendar)
          if (!calendar) throw new Error(`日历标签 "${args.calendar}" 不存在`)
          events = events.filter(item => item.calendar_id === calendar.id)
        }
        if (!events.length) return '该日期范围内暂无日程'
        return events.map(event => this.formatCalendarEvent(event, data.calendars)).join('\n')
      }

      case 'create_calendar_event': {
        const kind = args.kind || 'event'
        const defaultName = kind === 'class' ? '课程' : kind === 'reminder' ? '提醒事项' : '日程'
        const calendarName = args.calendar || defaultName
        const calendar = this.dbService.getCalendarCalendars().find(item => item.name === calendarName)
        if (!calendar) throw new Error(`日历标签 "${calendarName}" 不存在，可用标签：${this.dbService.getCalendarCalendars().map(item => item.name).join('、')}`)
        const isAllDay = kind === 'reminder' ? true : Boolean(args.all_day)
        const event = this.dbService.createCalendarEvent({
          calendar_id: calendar.id,
          title: args.title,
          kind,
          start_date: args.start_date,
          end_date: args.end_date || args.start_date,
          start_time: isAllDay ? null : (args.start_time || '09:00'),
          end_time: isAllDay ? null : (args.end_time || '10:00'),
          all_day: isAllDay ? 1 : 0,
          location: args.location || '',
          notes: args.notes || '',
          recurrence_type: args.recurrence_type || 'none',
          recurrence_value: args.recurrence_value || '',
          recurrence_end_date: args.recurrence_end_date || null
        })
        return `成功创建${kind === 'reminder' ? '提醒事项' : kind === 'class' ? '课程' : '日程'}: ${event.title} (ID: ${event.id})`
      }

      case 'update_calendar_event': {
        const existing = this.dbService.getCalendarEventById(args.event_id)
        if (!existing) throw new Error(`日程ID ${args.event_id} 不存在`)
        const updateData = {}
        for (const key of ['title', 'start_date', 'end_date', 'start_time', 'end_time', 'location', 'notes', 'recurrence_type', 'recurrence_value', 'recurrence_end_date']) {
          if (args[key] !== undefined) updateData[key] = args[key]
        }
        if (args.all_day !== undefined) updateData.all_day = args.all_day ? 1 : 0
        if (args.calendar !== undefined) {
          const calendar = this.dbService.getCalendarCalendars().find(item => item.name === args.calendar)
          if (!calendar) throw new Error(`日历标签 "${args.calendar}" 不存在`)
          updateData.calendar_id = calendar.id
        }
        const options = args.scope ? { scope: args.scope, occurrenceDate: args.occurrence_date } : {}
        this.dbService.updateCalendarEvent(args.event_id, updateData, options)
        return `成功更新日程 "${existing.title}"`
      }

      case 'delete_calendar_event': {
        const existing = this.dbService.getCalendarEventById(args.event_id)
        if (!existing) throw new Error(`日程ID ${args.event_id} 不存在`)
        const options = args.scope ? { scope: args.scope, occurrenceDate: args.occurrence_date } : { scope: 'all' }
        this.dbService.deleteCalendarEvent(args.event_id, options)
        return `成功删除日程 "${existing.title}"`
      }

      case 'convert_lunar_date': {
        const { LunarDay } = await import('tyme4ts')
        const solar = LunarDay.fromYmd(args.lunar_year, args.lunar_month, args.lunar_day).getSolarDay()
        return `农历 ${args.lunar_year} 年 ${args.lunar_month} 月 ${args.lunar_day} 日 = 阳历 ${solar.getYear()}-${String(solar.getMonth()).padStart(2, '0')}-${String(solar.getDay()).padStart(2, '0')}`
      }

      case 'list_expenses': {
        let rows = this.dbService.listExpenses()
        if (args.status) rows = rows.filter(row => row.status === args.status)
        if (args.fund) rows = rows.filter(row => (row.fund || '') === args.fund)
        if (args.fund_id !== undefined && args.fund_id !== null) {
          rows = args.fund_id === 'none'
            ? rows.filter(row => !row.fund_id)
            : rows.filter(row => row.fund_id === Number(args.fund_id))
        }
        if (args.from) rows = rows.filter(row => row.spent_on >= args.from)
        if (args.to) rows = rows.filter(row => row.spent_on <= args.to)
        if (!rows.length) return '暂无报销记录'
        const total = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
        const lines = rows.map(row => {
          const parts = [
            `ID: ${row.id}`,
            row.spent_on,
            row.item,
            `¥${(Number(row.amount) || 0).toFixed(2)}`,
            row.status
          ]
          if (row.fund) parts.push(row.fund)
          if (row.submitted_on) parts.push(`提交 ${row.submitted_on}`)
          if (row.reimbursed_on) parts.push(`到账 ${row.reimbursed_on}`)
          if (row.tags?.length) parts.push(`标签 ${row.tags.map(tag => tag.name).join('、')}`)
          parts.push(`凭证 ${row.receipts?.length || 0} 个`)
          if (row.note) parts.push(row.note)
          return parts.join(' | ')
        })
        const byStatus = {}
        for (const row of rows) {
          const key = row.status
          byStatus[key] = (byStatus[key] || 0) + (Number(row.amount) || 0)
        }
        const statusLine = Object.entries(byStatus)
          .map(([key, value]) => `${key} ¥${value.toFixed(2)}`)
          .join(' · ')
        return `${lines.join('\n')}\n合计 ${rows.length} 笔：¥${total.toFixed(2)}（${statusLine}）`
      }

      case 'get_expense': {
        const row = this.dbService.getExpense(args.expense_id)
        if (!row) throw new Error(`报销记录ID ${args.expense_id} 不存在`)
        const lines = [
          `ID: ${row.id}`,
          `事项: ${row.item}`,
          `金额: ¥${(Number(row.amount) || 0).toFixed(2)}`,
          `状态: ${row.status}`,
          `发生日: ${row.spent_on}`,
          `经费: ${row.fund ? `${row.fund}（ID: ${row.fund_id}）` : '未指定'}`,
          `提交: ${row.submitted_on || '—'}`,
          `到账: ${row.reimbursed_on || '—'}`,
          `标签: ${row.tags?.length ? row.tags.map(tag => `${tag.name}(ID:${tag.id})`).join('、') : '—'}`,
          `备注: ${row.note || '—'}`
        ]
        const receipts = row.receipts?.length
          ? row.receipts.map(receipt => `  - ID ${receipt.id} | ${receipt.original_filename} | ${Math.round((receipt.file_size || 0) / 1024)} KB`).join('\n')
          : '  （无）'
        return `${lines.join('\n')}\n凭证:\n${receipts}`
      }

      case 'list_expense_funds': {
        const funds = this.dbService.listExpenseFunds()
        if (!funds.length) return '暂无经费项目'
        return funds.map(fund => {
          const parts = [`ID: ${fund.id}`, fund.name]
          if (fund.budget) {
            const used = Number(fund.used_amount) || 0
            parts.push(`已用 ¥${used.toFixed(2)} / ¥${Number(fund.budget).toFixed(2)}`, `剩 ¥${(fund.budget - used).toFixed(2)}`)
          } else {
            parts.push(`未设总额（已用 ¥${(Number(fund.used_amount) || 0).toFixed(2)}）`)
          }
          if (fund.start_date || fund.end_date) parts.push(`${fund.start_date || '—'} → ${fund.end_date || '—'}`)
          parts.push(`${fund.expense_count || 0} 笔`)
          if (fund.note) parts.push(fund.note)
          return parts.join(' | ')
        }).join('\n')
      }

      case 'create_expense_fund': {
        const fund = this.dbService.createExpenseFund({
          name: args.name,
          budget: args.budget,
          start_date: args.start_date,
          end_date: args.end_date,
          note: args.note
        })
        return `已创建经费：${fund.name}（ID: ${fund.id}${fund.budget ? `，总额 ¥${Number(fund.budget).toFixed(2)}` : ''}）`
      }

      case 'update_expense_fund': {
        const existing = this.dbService.listExpenseFunds().find(fund => fund.id === args.fund_id)
        if (!existing) throw new Error(`经费ID ${args.fund_id} 不存在`)
        const fund = this.dbService.updateExpenseFund(args.fund_id, {
          name: args.name,
          budget: args.budget,
          start_date: args.start_date,
          end_date: args.end_date,
          note: args.note
        })
        return `已更新经费：${fund.name}（ID: ${fund.id}）`
      }

      case 'delete_expense_fund': {
        const existing = this.dbService.listExpenseFunds().find(fund => fund.id === args.fund_id)
        if (!existing) throw new Error(`经费ID ${args.fund_id} 不存在`)
        this.dbService.deleteExpenseFund(args.fund_id)
        return `已删除经费：${existing.name}（${existing.expense_count || 0} 笔记录回到「未指定」）`
      }

      case 'list_expense_tags': {
        const tags = this.dbService.listExpenseTags()
        if (!tags.length) return '暂无报销标签'
        return tags.map(tag => `ID: ${tag.id} | ${tag.name} | ${tag.expense_count || 0} 笔`).join('\n')
      }

      case 'create_expense_tag': {
        const tag = this.dbService.createExpenseTag({ name: args.name })
        return `已创建标签：${tag.name}（ID: ${tag.id}）`
      }

      case 'update_expense_tag': {
        const tag = this.dbService.updateExpenseTag(args.tag_id, { name: args.name })
        return `已重命名标签：${tag.name}（ID: ${tag.id}）`
      }

      case 'delete_expense_tag': {
        const tag = this.dbService.listExpenseTags().find(item => item.id === args.tag_id)
        if (!tag) throw new Error(`标签ID ${args.tag_id} 不存在`)
        this.dbService.deleteExpenseTag(args.tag_id)
        return `已删除标签：${tag.name}（${tag.expense_count || 0} 笔记录解除关联）`
      }

      case 'add_expense_receipt': {
        const expense = this.dbService.getExpense(args.expense_id)
        if (!expense) throw new Error(`报销记录ID ${args.expense_id} 不存在`)
        const filePath = path.resolve(String(args.file_path || ''))
        if (!fs.existsSync(filePath)) throw new Error(`文件不存在：${filePath}`)
        const stat = fs.statSync(filePath)
        if (!stat.isFile()) throw new Error('只能添加文件')
        if (stat.size > 50 * 1024 * 1024) throw new Error('单个凭证不能超过 50MB')
        const ext = path.extname(filePath).toLowerCase()
        const mime = {
          '.pdf': 'application/pdf',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.webp': 'image/webp',
          '.heic': 'image/heic'
        }[ext] || 'application/octet-stream'
        const receipt = this.dbService.addExpenseReceipt(args.expense_id, {
          name: path.basename(filePath),
          buffer: fs.readFileSync(filePath),
          mime_type: mime
        })
        return `已添加凭证：${receipt.original_filename}（ID: ${receipt.id}，${Math.round((receipt.file_size || 0) / 1024)} KB）到「${expense.item}」`
      }

      case 'rename_expense_receipt': {
        const receipt = this.dbService.renameExpenseReceipt(args.receipt_id, args.name)
        return `已重命名凭证：${receipt.original_filename}（ID: ${receipt.id}）`
      }

      case 'delete_expense_receipt': {
        const receipt = this.dbService.getExpenseReceiptById(args.receipt_id)
        if (!receipt) throw new Error(`凭证ID ${args.receipt_id} 不存在`)
        this.dbService.deleteExpenseReceipt(args.receipt_id)
        return `已删除凭证：${receipt.original_filename}`
      }

      case 'export_expense_receipts': {
        const stamp = new Date().toISOString().slice(0, 10)
        const target = args.target_path
          ? path.resolve(String(args.target_path))
          : path.join(require('os').homedir(), 'Downloads', `报销凭证-${stamp}.zip`)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        const info = await this.dbService.zipExpenseReceipts(target, args.expense_id || null)
        return `已导出 ${info.files} 个凭证到 ${target}`
      }

      case 'create_expense': {
        const row = this.dbService.createExpense({
          item: args.item,
          amount: args.amount,
          fund: args.fund,
          fund_id: args.fund_id,
          spent_on: args.spent_on,
          status: args.status,
          submitted_on: args.submitted_on,
          reimbursed_on: args.reimbursed_on,
          note: args.note,
          tag_ids: args.tags !== undefined ? this.dbService._resolveExpenseTagIds(args.tags) : undefined
        })
        return `已记录报销：${row.item} ¥${(Number(row.amount) || 0).toFixed(2)}（ID: ${row.id}，状态: ${row.status}${row.fund ? `，经费: ${row.fund}` : ''}）`
      }

      case 'update_expense': {
        const existing = this.dbService.getExpense(args.expense_id)
        if (!existing) throw new Error(`报销记录ID ${args.expense_id} 不存在`)
        const row = this.dbService.updateExpense(args.expense_id, {
          item: args.item,
          amount: args.amount,
          fund: args.fund,
          fund_id: args.fund_id,
          spent_on: args.spent_on,
          status: args.status,
          submitted_on: args.submitted_on,
          reimbursed_on: args.reimbursed_on,
          note: args.note,
          tag_ids: args.tags !== undefined ? this.dbService._resolveExpenseTagIds(args.tags) : undefined
        })
        return `已更新报销：${row.item}（ID: ${row.id}，状态: ${row.status}${row.reimbursed_on ? `，到账 ${row.reimbursed_on}` : ''}）`
      }

      case 'delete_expense': {
        const existing = this.dbService.getExpense(args.expense_id)
        if (!existing) throw new Error(`报销记录ID ${args.expense_id} 不存在`)
        this.dbService.deleteExpense(args.expense_id)
        return `已删除报销：${existing.item} ¥${(Number(existing.amount) || 0).toFixed(2)}（ID: ${existing.id}，可恢复）`
      }

      case 'restore_expense': {
        const restored = this.dbService.restoreExpense(args.expense_id)
        if (!restored) throw new Error(`找不到已删除的报销ID ${args.expense_id}`)
        return `已恢复报销：${restored.item} ¥${(Number(restored.amount) || 0).toFixed(2)}`
      }

      case 'list_finance_accounts': {
        const data = this.dbService.listFinanceData()
        if (!data.accounts.length) return '暂无账户'
        return data.accounts.map(a =>
          `ID: ${a.id} | ${a.name} | ${FIN_ACCOUNT_TYPE_LABELS[a.type] || a.type} | 余额: ¥${(Number(a.balance) || 0).toFixed(2)}${a.note ? ` | 备注: ${a.note}` : ''}${a.documentCount ? ` | 历史明细: ${a.documentCount} 个` : ''}`
        ).join('\n')
      }

      case 'create_finance_account': {
        const next = this.dbService.createFinanceAccount({
          name: args.name, type: args.type, balance: args.balance, note: args.note
        })
        const acct = next.accounts.find(a => a.name === String(args.name || '').trim())
        return `已创建账户：${acct ? acct.name : args.name}（ID: ${acct ? acct.id : '?'}，余额 ¥${(Number(acct?.balance) || 0).toFixed(2)}）`
      }

      case 'update_finance_account': {
        const data = this.dbService.listFinanceData()
        const current = data.accounts.find(a => a.id === Number(args.account_id))
        if (!current) throw new Error(`账户ID ${args.account_id} 不存在`)
        const next = this.dbService.updateFinanceAccount(current.id, {
          name: args.name !== undefined ? args.name : current.name,
          type: args.type !== undefined ? args.type : current.type,
          balance: args.balance !== undefined ? args.balance : current.balance,
          note: args.note !== undefined ? args.note : current.note
        })
        const acct = next.accounts.find(a => a.id === current.id)
        return `已更新账户：${acct.name}（ID: ${acct.id}，余额 ¥${(Number(acct.balance) || 0).toFixed(2)}）`
      }

      case 'delete_finance_account': {
        const data = this.dbService.listFinanceData()
        const current = data.accounts.find(a => a.id === Number(args.account_id))
        if (!current) throw new Error(`账户ID ${args.account_id} 不存在`)
        this.dbService.deleteFinanceAccount(current.id)
        return `已删除账户：${current.name}（ID: ${current.id}）`
      }

      case 'list_finance_account_documents': {
        const hasFilter = (args.account_id !== undefined && args.account_id !== null && String(args.account_id).trim() !== '') || Boolean(String(args.account || '').trim())
        let account = null
        if (hasFilter) {
          const data = this.dbService.listFinanceData()
          account = this.resolveFinanceAccount(data, args.account_id, args.account)
        }
        const documents = this.dbService.listFinanceAccountDocuments(account ? account.id : null)
        if (!documents.length) return account ? `账户「${account.name}」暂无历史明细文件` : '暂无账户历史明细文件'
        return documents.map(doc =>
          `ID: ${doc.id} | 账户: ${doc.account_name || account?.name || doc.account_id} | ${doc.original_filename} | ${Math.max(1, Math.round((Number(doc.file_size) || 0) / 1024))} KB | ${doc.mime_type || '未知类型'} | 上传: ${String(doc.created_at || '').slice(0, 19)}${doc.note ? ` | 备注: ${doc.note}` : ''}`
        ).join('\n')
      }

      case 'add_finance_account_document': {
        const data = this.dbService.listFinanceData()
        const account = this.resolveFinanceAccount(data, args.account_id, args.account)
        const filePath = path.resolve(String(args.file_path || ''))
        if (!fs.existsSync(filePath)) throw new Error(`文件不存在：${filePath}`)
        const stat = fs.statSync(filePath)
        if (!stat.isFile()) throw new Error('只能添加文件')
        if (stat.size > 50 * 1024 * 1024) throw new Error('单个历史明细文件不能超过 50MB')
        const doc = this.dbService.addFinanceAccountDocument(account.id, {
          name: String(args.name || '').trim() || path.basename(filePath),
          buffer: fs.readFileSync(filePath),
          mime_type: mimeForAccountDocument(filePath),
          note: args.note
        })
        return `已添加历史明细：${doc.original_filename}（ID: ${doc.id}，${Math.max(1, Math.round((Number(doc.file_size) || 0) / 1024))} KB）到账户「${account.name}」`
      }

      case 'rename_finance_account_document': {
        const existing = this.dbService.getFinanceAccountDocumentById(args.document_id)
        if (!existing) throw new Error(`历史明细文件ID ${args.document_id} 不存在`)
        const doc = this.dbService.renameFinanceAccountDocument(args.document_id, args.name)
        return `已重命名历史明细：${doc.original_filename}（ID: ${doc.id}）`
      }

      case 'delete_finance_account_document': {
        const existing = this.dbService.getFinanceAccountDocumentById(args.document_id)
        if (!existing) throw new Error(`历史明细文件ID ${args.document_id} 不存在`)
        this.dbService.deleteFinanceAccountDocument(args.document_id)
        return `已删除历史明细：${existing.original_filename}（ID: ${existing.id}）`
      }

      case 'list_finance_categories': {
        const data = this.dbService.listFinanceData()
        const fmt = kind => data.categories[kind].length
          ? data.categories[kind].map(n => `${n}(${data.categoryIcons?.[kind]?.[n] || '-'})`).join('、')
          : '无'
        return `支出分类: ${fmt('expense')}\n收入分类: ${fmt('income')}`
      }

      case 'create_finance_category': {
        const next = this.dbService.createFinanceCategory({ kind: args.kind, name: args.name, icon: args.icon })
        const kind = args.kind === 'income' ? 'income' : 'expense'
        const name = String(args.name || '').trim()
        if (!next.categories[kind].includes(name)) throw new Error('分类创建失败')
        return `已创建${kind === 'income' ? '收入' : '支出'}分类：${name}（图标 ${next.categoryIcons?.[kind]?.[name] || '-'}）`
      }

      case 'update_finance_category': {
        const kind = args.kind === 'income' ? 'income' : 'expense'
        const oldName = String(args.name || '').trim()
        const data = this.dbService.listFinanceData()
        if (!data.categories[kind].includes(oldName)) throw new Error(`分类「${oldName}」不存在`)
        const next = this.dbService.updateFinanceCategory(kind, oldName, {
          name: args.new_name !== undefined ? args.new_name : oldName,
          icon: args.icon !== undefined ? args.icon : data.categoryIcons?.[kind]?.[oldName]
        })
        const finalName = args.new_name !== undefined ? String(args.new_name || '').trim() : oldName
        return `已更新${kind === 'income' ? '收入' : '支出'}分类：${oldName}${finalName !== oldName ? ` → ${finalName}` : ''}（图标 ${next.categoryIcons?.[kind]?.[finalName] || '-'}）`
      }

      case 'delete_finance_category': {
        const kind = args.kind === 'income' ? 'income' : 'expense'
        const name = String(args.name || '').trim()
        const data = this.dbService.listFinanceData()
        if (!data.categories[kind].includes(name)) throw new Error(`分类「${name}」不存在`)
        this.dbService.deleteFinanceCategory({ kind, name })
        return `已删除${kind === 'income' ? '收入' : '支出'}分类：${name}`
      }

      case 'list_finance_tags': {
        const data = this.dbService.listFinanceData()
        if (!data.tags.length) return '暂无财务标签'
        const counts = new Map()
        for (const t of data.transactions) for (const id of t.tags || []) counts.set(id, (counts.get(id) || 0) + 1)
        return data.tags.map(t => `ID: ${t.id} | ${t.name} | 使用 ${counts.get(t.id) || 0} 笔`).join('\n')
      }

      case 'create_finance_tag': {
        const next = this.dbService.createFinanceTag({ name: args.name })
        const tag = next.tags.find(t => t.name === String(args.name || '').trim())
        return `已创建标签：${tag ? tag.name : args.name}（ID: ${tag ? tag.id : '?'}）`
      }

      case 'update_finance_tag': {
        const data = this.dbService.listFinanceData()
        const current = data.tags.find(t => t.id === Number(args.tag_id))
        if (!current) throw new Error(`标签ID ${args.tag_id} 不存在`)
        const next = this.dbService.updateFinanceTag(current.id, { name: args.name })
        const tag = next.tags.find(t => t.id === current.id)
        return `已重命名标签：${current.name} → ${tag ? tag.name : args.name}（ID: ${current.id}）`
      }

      case 'delete_finance_tag': {
        const data = this.dbService.listFinanceData()
        const current = data.tags.find(t => t.id === Number(args.tag_id))
        if (!current) throw new Error(`标签ID ${args.tag_id} 不存在`)
        this.dbService.deleteFinanceTag(current.id)
        return `已删除标签：${current.name}（ID: ${current.id}）`
      }

      case 'list_finance_transactions': {
        const data = this.dbService.listFinanceData()
        const acctName = new Map(data.accounts.map(a => [a.id, a.name]))
        const tagName = new Map(data.tags.map(t => [t.id, t.name]))
        const investAcctIds = new Set(data.accounts.filter(a => a.type === 'invest').map(a => a.id))
        let rows = data.transactions.filter(t =>
          t.category !== '投资' && t.category !== '投资收入' &&
          !investAcctIds.has(t.accountId) && !investAcctIds.has(t.toAccountId)
        )
        if (args.month) rows = rows.filter(t => String(t.date || '').startsWith(String(args.month)))
        if (args.from) rows = rows.filter(t => String(t.date || '') >= String(args.from))
        if (args.to) rows = rows.filter(t => String(t.date || '') <= String(args.to))
        if (args.type) rows = rows.filter(t => t.type === args.type)
        if (args.category) rows = rows.filter(t => t.category === String(args.category))
        if (args.account !== undefined && args.account !== null && String(args.account).trim() !== '') {
          const q = String(args.account).trim()
          rows = rows.filter(t => String(t.accountId) === q || String(t.toAccountId) === q || acctName.get(t.accountId) === q || acctName.get(t.toAccountId) === q)
        }
        if (args.keyword !== undefined && args.keyword !== null && String(args.keyword).trim() !== '') {
          const q = String(args.keyword).trim().toLowerCase()
          rows = rows.filter(t => {
            const hay = [
              t.desc, t.note, t.category, acctName.get(t.accountId), acctName.get(t.toAccountId),
              ...(t.tags || []).map(id => tagName.get(id))
            ].filter(Boolean).join(' ').toLowerCase()
            return hay.includes(q)
          })
        }
        const total = rows.length
        const limitRaw = Number(args.limit)
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(500, Math.floor(limitRaw)) : 100
        const shown = rows.slice(0, limit)
        if (!total) return '没有符合条件的流水'
        const head = total > shown.length ? `共 ${total} 笔，显示最近 ${shown.length} 笔` : `共 ${total} 笔`
        return head + '\n' + shown.map(t => this.formatFinanceTransactionLine(t, data)).join('\n')
      }

      case 'create_finance_transaction': {
        const data = this.dbService.listFinanceData()
        const account = this.resolveFinanceAccount(data, args.account_id, args.account)
        const type = args.type || 'expense'
        if (!['expense', 'income', 'transfer'].includes(type)) throw new Error('type 必须是 expense/income/transfer')
        let toAccount = null
        if (type === 'transfer') {
          toAccount = this.resolveFinanceAccount(data, args.to_account_id, args.to_account)
          if (toAccount.id === account.id) throw new Error('转出和转入账户不能相同')
        }
        const tagIds = args.tags !== undefined ? this.resolveFinanceTagIds(data, args.tags) : []
        const next = this.dbService.createFinanceTransaction({
          date: args.date,
          time: args.time,
          desc: args.desc,
          note: args.note,
          type,
          amount: args.amount,
          category: args.category || (type === 'income' ? '其他收入' : type === 'transfer' ? '' : '其他'),
          accountId: account.id,
          toAccountId: toAccount ? toAccount.id : null,
          tags: tagIds,
          src: '[mcp]'
        })
        const created = next.transactions.reduce((m, t) => (!m || t.id > m.id ? t : m), null)
        return `已记录流水：${this.formatFinanceTransactionLine(created, next)}`
      }

      case 'update_finance_transaction': {
        const data = this.dbService.listFinanceData()
        const existing = data.transactions.find(t => t.id === Number(args.transaction_id))
        if (!existing) throw new Error(`流水ID ${args.transaction_id} 不存在`)
        const type = args.type !== undefined ? args.type : existing.type
        if (!['expense', 'income', 'transfer'].includes(type)) throw new Error('type 必须是 expense/income/transfer')
        const accountId = (args.account !== undefined || args.account_id !== undefined)
          ? this.resolveFinanceAccount(data, args.account_id, args.account).id
          : existing.accountId
        let toAccountId = existing.toAccountId
        if (type === 'transfer') {
          if (args.to_account !== undefined || args.to_account_id !== undefined || existing.type !== 'transfer') {
            toAccountId = this.resolveFinanceAccount(data, args.to_account_id, args.to_account).id
          }
          if (!toAccountId || toAccountId === accountId) throw new Error('转出和转入账户不能相同')
        } else {
          toAccountId = null
        }
        const tags = args.tags !== undefined ? this.resolveFinanceTagIds(data, args.tags) : existing.tags
        const next = this.dbService.updateFinanceTransaction(existing.id, {
          date: args.date !== undefined ? args.date : existing.date,
          time: args.time !== undefined ? args.time : existing.time,
          desc: args.desc !== undefined ? args.desc : existing.desc,
          note: args.note !== undefined ? args.note : existing.note,
          type,
          amount: args.amount !== undefined ? args.amount : existing.amount,
          category: args.category !== undefined ? args.category : (type === 'transfer' ? '' : existing.category),
          accountId,
          toAccountId,
          tags,
          src: existing.src
        })
        const updated = next.transactions.find(t => t.id === existing.id)
        return `已更新流水：${this.formatFinanceTransactionLine(updated, next)}`
      }

      case 'delete_finance_transaction': {
        const data = this.dbService.listFinanceData()
        const existing = data.transactions.find(t => t.id === Number(args.transaction_id))
        if (!existing) throw new Error(`流水ID ${args.transaction_id} 不存在`)
        this.dbService.deleteFinanceTransaction(existing.id)
        return `已删除流水：ID: ${existing.id} | ${existing.date} | ${FIN_TX_TYPE_LABELS[existing.type] || existing.type} | ${existing.category || '-'} | ¥${(Number(existing.amount) || 0).toFixed(2)} | ${existing.desc || ''}`
      }

      case 'get_finance_summary': {
        const data = this.dbService.listFinanceData()
        return this.buildFinanceSummary(data, args)
      }

      case 'list_finance_rules': {
        const rows = this.dbService.listFinanceRules({ scope: args.scope })
        if (!rows.length) return '暂无匹配的财务规则'
        return rows.map(r => {
          const exclude = r.excludePattern ? `（排除 ${r.excludePattern}）` : ''
          const target = r.target ? ` → ${r.target}` : ''
          return `ID:${r.id} | ${r.scope} | 来源:${r.source || '*'} | ${r.matchType}:${r.pattern}${exclude} | ${r.action}${target} | 优先级:${r.priority}${r.note ? ` | ${r.note}` : ''}`
        }).join('\n')
      }

      case 'resolve_finance_category': {
        const result = this.dbService.resolveFinanceCategory({
          text: args.text,
          source: args.source,
          sourceCategory: args.source_category,
          txnType: args.txn_type
        })
        const rule = result.matchedRule
        const lines = []
        if (result.action === 'map_category' || result.action === 'map_income_category') {
          lines.push(`分类: ${result.category}`)
        } else {
          lines.push(`动作: ${result.action}${result.category ? ` | 目标: ${result.category}` : ''}`)
        }
        lines.push(`命中规则: ${rule
          ? `ID:${rule.id} | ${rule.scope} | 来源:${rule.source || '*'} | ${rule.matchType}:${rule.pattern}${rule.excludePattern ? `（排除 ${rule.excludePattern}）` : ''} | ${rule.action}${rule.target ? ` → ${rule.target}` : ''}`
          : '无（使用默认分类）'}`)
        if (result.note) lines.push(`说明: ${result.note}`)
        return lines.join('\n')
      }

      case 'resolve_finance_account': {
        const result = this.dbService.resolveFinanceAccount(args.payment)
        if (!result.account) return `未命中账户映射：${result.note}`
        const rule = result.matchedRule
        return `账户: ${result.account} | 命中规则: ID:${rule.id} | ${rule.matchType}:${rule.pattern} → ${rule.target}${result.note ? ` | ${result.note}` : ''}`
      }

      case 'list_investment_holdings': {
        const data = this.dbService.listInvestmentData()
        if (!data.holdings.length) return '暂无投资持仓'
        const { summary } = data
        const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
        const head = `总市值 ${fmt(summary.totalValue)} | 成本 ${fmt(summary.totalCost)} | 浮动 ${summary.floatPnl >= 0 ? '+' : ''}${fmt(summary.floatPnl)} | 已实现 ${summary.realizedPnl >= 0 ? '+' : ''}${fmt(summary.realizedPnl)} | 累计收益 ${summary.totalPnl >= 0 ? '+' : ''}${fmt(summary.totalPnl)}${summary.returnRate == null ? '' : ` (${summary.returnRate >= 0 ? '+' : ''}${summary.returnRate.toFixed(2)}%)`}`
        return head + '\n' + data.holdings.map(h => this.formatInvestmentHoldingLine(h)).join('\n')
      }

      case 'create_investment_holding': {
        const data = this.dbService.listInvestmentData()
        const acct = this.resolveInvestmentAccount(data, args.account_id, args.account)
        const next = this.dbService.createInvestmentHolding({
          accountId: acct.id, name: args.name, code: args.code, assetClass: args.asset_class,
          shares: args.shares, nav: args.nav, cost: args.cost, note: args.note, navUpdatedAt: args.nav_updated_at
        })
        const h = next.holdings.reduce((m, x) => (!m || x.id > m.id ? x : m), null)
        return `已新增持仓：${this.formatInvestmentHoldingLine(h)}\n账户余额已同步：${acct.name} → ¥${(next.accounts.find(a => a.id === acct.id)?.balance || 0).toFixed(2)}`
      }

      case 'update_investment_holding': {
        const data = this.dbService.listInvestmentData()
        const current = data.holdings.find(h => h.id === Number(args.holding_id))
        if (!current) throw new Error(`持仓ID ${args.holding_id} 不存在`)
        const next = this.dbService.updateInvestmentHolding(current.id, {
          accountId: args.account_id !== undefined ? args.account_id : current.accountId,
          name: args.name !== undefined ? args.name : current.name,
          code: args.code !== undefined ? args.code : current.code,
          assetClass: args.asset_class !== undefined ? args.asset_class : current.assetClass,
          shares: args.shares !== undefined ? args.shares : current.shares,
          nav: args.nav !== undefined ? args.nav : current.nav,
          cost: args.cost !== undefined ? args.cost : current.cost,
          note: args.note !== undefined ? args.note : current.note
        })
        const updated = next.holdings.find(h => h.id === current.id)
        return `已更新持仓：${this.formatInvestmentHoldingLine(updated)}`
      }

      case 'delete_investment_holding': {
        const data = this.dbService.listInvestmentData()
        const current = data.holdings.find(h => h.id === Number(args.holding_id))
        if (!current) throw new Error(`持仓ID ${args.holding_id} 不存在`)
        this.dbService.deleteInvestmentHolding(current.id)
        return `已删除持仓：${current.name}（ID: ${current.id}），账户余额与快照已同步`
      }

      case 'sync_investment_navs': {
        const data = this.dbService.listInvestmentData()
        const updates = (Array.isArray(args.updates) ? args.updates : []).map(item => {
          const h = this.resolveInvestmentHolding(data, { id: item.holding_id ?? item.id, code: item.code, name: item.name })
          if (!h) throw new Error('每条更新需提供 holding_id / code / name 之一')
          return { holdingId: h.id, nav: item.nav }
        })
        if (!updates.length) throw new Error('updates 不能为空')
        const beforeTotal = data.summary.totalValue
        const beforeBalances = new Map(data.accounts.map(a => [a.id, a.balance]))
        const next = this.dbService.syncInvestmentNavs({
          updates, source: args.source || 'mcp', snapshotAt: args.snapshot_at, note: args.note
        })
        const lines = updates.map(u => {
          const h = next.holdings.find(x => x.id === u.holdingId)
          return h ? this.formatInvestmentHoldingLine(h) : `ID:${u.holdingId} → ${u.nav}`
        })
        const delta = next.summary.totalValue - beforeTotal
        const changedAccounts = next.accounts
          .filter(a => a.type === 'invest' && Math.abs(a.balance - (beforeBalances.get(a.id) || 0)) >= 0.005)
          .map(a => `${a.name} → ¥${a.balance.toFixed(2)}`)
        const latest = next.valuations[0]
        return `已同步 ${updates.length} 只持仓净值，生成快照 ${latest ? latest.snapshotAt : ''}\n${lines.join('\n')}\n总市值：¥${next.summary.totalValue.toFixed(2)}（${delta >= 0 ? '+' : ''}¥${delta.toFixed(2)}）${changedAccounts.length ? `\n投资账户余额：${changedAccounts.join('；')}` : ''}\n未生成财务收支流水。`
      }

      case 'list_investment_trades': {
        const data = this.dbService.listInvestmentData()
        let rows = data.trades.slice()
        if (args.type) rows = rows.filter(t => t.type === args.type)
        if (args.from) rows = rows.filter(t => String(t.date) >= String(args.from))
        if (args.to) rows = rows.filter(t => String(t.date) <= String(args.to))
        if (args.holding !== undefined && args.holding !== null && String(args.holding).trim() !== '') {
          const q = String(args.holding).trim()
          rows = rows.filter(t => String(t.holdingId) === q || t.holdingName === q || t.holdingCode === q)
        }
        const limitRaw = Number(args.limit)
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(500, Math.floor(limitRaw)) : 100
        const shown = rows.slice(0, limit)
        if (!rows.length) return '暂无投资交易记录'
        const head = rows.length > shown.length ? `共 ${rows.length} 笔，显示最近 ${shown.length} 笔` : `共 ${rows.length} 笔`
        return head + '\n' + shown.map(t => this.formatInvestmentTradeLine(t)).join('\n')
      }

      case 'create_investment_trade': {
        const data = this.dbService.listInvestmentData()
        const cash = this.resolveInvestmentCashAccount(data, args.cash_account_id, args.cash_account)
        let holdingId = args.holding_id
        if (holdingId === undefined && args.holding_name) {
          // 买入新持仓由数据库层直接创建
        } else if (holdingId !== undefined) {
          holdingId = this.resolveInvestmentHolding(data, { id: holdingId }).id
        }
        let accountId = args.account_id !== undefined ? Number(args.account_id) : undefined
        if (accountId !== undefined) accountId = this.resolveInvestmentAccount(data, accountId).id
        else if (args.account) accountId = this.resolveInvestmentAccount(data, undefined, args.account).id
        if (!holdingId && !accountId && args.holding_name) {
          // 若只给了 holding_name，仍需要 account_id / account
          throw new Error('买入新持仓需提供投资账户 account 或 account_id')
        }
        const next = this.dbService.createInvestmentTrade({
          type: args.type, date: args.date, holdingId, accountId,
          holdingName: args.holding_name, holdingCode: args.holding_code, assetClass: args.asset_class,
          shares: args.shares, nav: args.nav, amount: args.amount, fee: args.fee,
          cashAccountId: cash ? cash.id : undefined, note: args.note
        })
        const created = next.trades.reduce((m, t) => (!m || t.id > m.id ? t : m), null)
        return `已记录投资交易：${this.formatInvestmentTradeLine(created)}`
      }

      case 'delete_investment_trade': {
        const data = this.dbService.listInvestmentData()
        const current = data.trades.find(t => t.id === Number(args.trade_id))
        if (!current) throw new Error(`投资交易ID ${args.trade_id} 不存在`)
        this.dbService.deleteInvestmentTrade(current.id)
        return `已删除投资交易：${this.formatInvestmentTradeLine(current)}`
      }

      case 'list_investment_valuations': {
        const data = this.dbService.listInvestmentData()
        if (!data.valuations.length) return '暂无投资净值快照'
        const limitRaw = Number(args.limit)
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(240, Math.floor(limitRaw)) : 50
        return data.valuations.slice(0, limit).map(v =>
          `${v.snapshotAt} | 总市值:¥${v.totalValue.toFixed(2)} | 成本:¥${v.totalCost.toFixed(2)} | 浮动:${v.floatPnl >= 0 ? '+' : ''}¥${v.floatPnl.toFixed(2)} | 已实现:${v.realizedPnl >= 0 ? '+' : ''}¥${v.realizedPnl.toFixed(2)} | 来源:${v.source}${v.note ? ` | ${v.note}` : ''}`
        ).join('\n')
      }

      case 'get_investment_summary': {
        const data = this.dbService.listInvestmentData()
        const s = data.summary
        const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
        const lines = [
          '投资汇总',
          `总市值: ${fmt(s.totalValue)}（${s.holdingsCount} 只持仓 · ${s.accountCount} 个账户）`,
          `持仓成本: ${fmt(s.totalCost)}`,
          `浮动盈亏: ${s.floatPnl >= 0 ? '+' : ''}${fmt(s.floatPnl)}`,
          `已实现盈亏: ${s.realizedPnl >= 0 ? '+' : ''}${fmt(s.realizedPnl)}`,
          `累计收益: ${s.totalPnl >= 0 ? '+' : ''}${fmt(s.totalPnl)}${s.returnRate == null ? '' : `（${s.returnRate >= 0 ? '+' : ''}${s.returnRate.toFixed(2)}%）`}`,
          `年化 XIRR: ${s.xirr == null ? '—' : `${s.xirr.toFixed(2)}%`}`,
          `最新净值更新: ${s.latestNavAt || '-'}`,
          `备注: 投资独立核算，不计入财务支出、收入与结余；账户余额已联动调整。`
        ]
        if (data.holdings.length) {
          lines.push('')
          lines.push('持仓明细:')
          lines.push(...data.holdings.map(h => '  ' + this.formatInvestmentHoldingLine(h)))
        }
        const investAccounts = data.accounts.filter(a => a.type === 'invest')
        if (investAccounts.length) {
          lines.push('')
          lines.push('投资账户余额:')
          lines.push(...investAccounts.map(a => `  ID:${a.id} | ${a.name} | ${fmt(a.balance)}${a.investCash ? `（可用现金 ${fmt(a.investCash)}）` : ''}`))
        }
        return lines.join('\n')
      }

      case 'list_fixed_assets': {
        const data = this.dbService.listFixedAssetsData()
        const s = data.summary
        const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
        const lines = [
          `固定资产总值: ${fmt(s.totalValue)}（${s.activeCount} 项使用中 · ${s.disposedCount} 项已处置）`,
          `购置成本: ${fmt(s.totalCost)} | 累计估值变动: ${s.totalValueChange >= 0 ? '+' : ''}${fmt(s.totalValueChange)}${s.totalValueChangeRate == null ? '' : `（${s.totalValueChangeRate >= 0 ? '+' : ''}${s.totalValueChangeRate.toFixed(2)}%）`}`,
          `未偿贷款: ${fmt(s.totalLoansOutstanding)}（${s.loanCount} 笔） | 固定资产净值: ${fmt(s.netValue)}`,
          `备注: 固定资产购置、重估、折旧与处置均不计入日常收支；估值变化直接联动财务账户余额。`
        ]
        if (!data.assets.length) lines.push('暂无固定资产')
        else {
          lines.push('')
          lines.push('固定资产明细:')
          lines.push(...data.assets.map(a => '  ' + this.formatFixedAssetLine(a)))
          const recent = data.assets.flatMap(a => a.valuations.map(v => ({ ...v, assetName: a.name })))
            .sort((x, y) => String(y.valuedAt).localeCompare(String(x.valuedAt))).slice(0, 12)
          if (recent.length) {
            lines.push('')
            lines.push('最近重估记录:')
            for (const v of recent) {
              lines.push(`  ${String(v.valuedAt).slice(0, 10)} | ${v.assetName} | ${fmt(v.previousValue)} → ${fmt(v.value)} | 变动 ${v.changeAmount >= 0 ? '+' : ''}${fmt(v.changeAmount)} | ${v.source}${v.note ? ` | ${v.note}` : ''}`)
            }
          }
        }
        if (data.loans.length) {
          lines.push('')
          lines.push('贷款负债:')
          lines.push(...data.loans.map(l => '  ' + this.formatFixedLoanLine(l)))
        }
        return lines.join('\n')
      }

      case 'get_fixed_assets_summary': {
        const s = this.dbService.listFixedAssetsData().summary
        const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
        const lines = [
          '固定资产汇总',
          `固定资产总值: ${fmt(s.totalValue)}（${s.activeCount} 项使用中）`,
          `购置成本: ${fmt(s.totalCost)}`,
          `累计估值变动: ${s.totalValueChange >= 0 ? '+' : ''}${fmt(s.totalValueChange)}${s.totalValueChangeRate == null ? '' : `（${s.totalValueChangeRate >= 0 ? '+' : ''}${s.totalValueChangeRate.toFixed(2)}%）`}`,
          `未偿贷款: ${fmt(s.totalLoansOutstanding)}（${s.loanCount} 笔）`,
          `固定资产净值: ${fmt(s.netValue)}`,
          `已处置资产处置损益: ${s.totalDisposalGainLoss >= 0 ? '+' : ''}${fmt(s.totalDisposalGainLoss)}`,
          `分类构成: ${s.categories.length ? s.categories.map(c => `${c.name} ${fmt(c.value)} (${c.pc.toFixed(1)}%)`).join('、') : '无'}`
        ]
        return lines.join('\n')
      }

      case 'create_fixed_asset': {
        const next = this.dbService.createFixedAsset({
          name: args.name, category: args.category, usage: args.usage,
          purchaseDate: args.purchase_date, purchaseCost: args.purchase_cost, currentValue: args.current_value,
          purchaseAccountId: args.purchase_account_id, valuationMethod: args.valuation_method, note: args.note
        })
        const created = next.assets.reduce((m, a) => (!m || a.id > m.id ? a : m), null)
        return `已新增固定资产：${this.formatFixedAssetLine(created)}\n财务账户余额已联动：${created.accountName} → ¥${(Number(created.accountBalance) || 0).toFixed(2)}`
      }

      case 'update_fixed_asset': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.assets.find(a => a.id === Number(args.asset_id))
        if (!current) throw new Error(`固定资产ID ${args.asset_id} 不存在`)
        const next = this.dbService.updateFixedAsset(current.id, {
          name: args.name, category: args.category, usage: args.usage,
          purchaseDate: args.purchase_date, purchaseCost: args.purchase_cost,
          valuationMethod: args.valuation_method, note: args.note
        })
        const updated = next.assets.find(a => a.id === current.id)
        return `已更新固定资产：${this.formatFixedAssetLine(updated)}`
      }

      case 'record_fixed_asset_valuation': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.assets.find(a => a.id === Number(args.asset_id))
        if (!current) throw new Error(`固定资产ID ${args.asset_id} 不存在`)
        const before = current.currentValue
        const next = this.dbService.recordFixedAssetValuation(current.id, {
          value: args.value, valuedAt: args.valued_at, note: args.note, source: args.source || 'mcp'
        })
        const updated = next.assets.find(a => a.id === current.id)
        const diff = updated.currentValue - before
        const valNote = args.note || (diff >= 0 ? '手动重估上调' : '手动重估下调')
        return `已记录重估：${updated.name} | ¥${before.toFixed(2)} → ¥${updated.currentValue.toFixed(2)} | 本次变动 ${diff >= 0 ? '+' : ''}¥${diff.toFixed(2)}\n说明: ${valNote}\n仅调整资产估值和账户余额，不计入收入/支出。`
      }

      case 'dispose_fixed_asset': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.assets.find(a => a.id === Number(args.asset_id))
        if (!current) throw new Error(`固定资产ID ${args.asset_id} 不存在`)
        const next = this.dbService.disposeFixedAsset(current.id, {
          disposedAt: args.disposed_at, proceeds: args.proceeds,
          disposalAccountId: args.disposal_account_id, note: args.note
        })
        const updated = next.assets.find(a => a.id === current.id)
        return `已处置固定资产：${updated.name}\n账面价值已清零（原 ¥${current.currentValue.toFixed(2)}） | 处置作价 ¥${updated.disposalProceeds.toFixed(2)} | 处置损益 ${updated.disposalGainLoss >= 0 ? '+' : ''}¥${updated.disposalGainLoss.toFixed(2)}${updated.disposalAccountName ? ` | 收款账户: ${updated.disposalAccountName}` : ''}\n处置损益单独记录，不计入日常收支。`
      }

      case 'list_fixed_asset_loans': {
        const data = this.dbService.listFixedAssetsData()
        if (!data.loans.length) return '暂无贷款'
        const fmt = v => `¥${(Number(v) || 0).toFixed(2)}`
        return data.loans.map(l => {
          const payments = l.payments.length
            ? '\n    还款: ' + l.payments.map(p => `${p.date} 总额 ${fmt(p.amount)}（本金 ${fmt(p.principal)} + 利息 ${fmt(p.interest)}，账户:${p.accountName || '-'}${p.interestCategory ? `，利息分类:${p.interestCategory}` : ''}）`).join('；')
            : ''
          return this.formatFixedLoanLine(l) + payments
        }).join('\n')
      }

      case 'create_fixed_asset_loan': {
        const next = this.dbService.createFixedAssetLoan({
          name: args.name, principal: args.principal, assetId: args.asset_id,
          startDate: args.start_date, termMonths: args.term_months, annualRate: args.annual_rate,
          disbursementAccountId: args.disbursement_account_id, accountName: args.account_name, note: args.note
        })
        const created = next.loans.reduce((m, l) => (!m || l.id > m.id ? l : m), null)
        return `已新增贷款：${this.formatFixedLoanLine(created)}\n已生成负债账户「${created.accountName}」，余额 ¥${(Number(next.accounts.find(a => a.id === created.accountId)?.balance) || 0).toFixed(2)}`
      }

      case 'update_fixed_asset_loan': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.loans.find(l => l.id === Number(args.loan_id))
        if (!current) throw new Error(`贷款ID ${args.loan_id} 不存在`)
        const next = this.dbService.updateFixedAssetLoan(current.id, {
          name: args.name, assetId: args.asset_id, startDate: args.start_date,
          termMonths: args.term_months, annualRate: args.annual_rate, note: args.note
        })
        return `已更新贷款：${this.formatFixedLoanLine(next.loans.find(l => l.id === current.id))}`
      }

      case 'delete_fixed_asset_loan': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.loans.find(l => l.id === Number(args.loan_id))
        if (!current) throw new Error(`贷款ID ${args.loan_id} 不存在`)
        this.dbService.deleteFixedAssetLoan(current.id)
        return `已删除贷款：${current.name}（ID: ${current.id}），负债账户已同步撤销`
      }

      case 'record_fixed_asset_loan_payment': {
        const data = this.dbService.listFixedAssetsData()
        const current = data.loans.find(l => l.id === Number(args.loan_id))
        if (!current) throw new Error(`贷款ID ${args.loan_id} 不存在`)
        const next = this.dbService.recordFixedAssetLoanPayment(current.id, {
          amount: args.amount, principal: args.principal, interest: args.interest,
          date: args.date, accountId: args.account_id, interestCategory: args.interest_category, note: args.note
        })
        const updated = next.loans.find(l => l.id === current.id)
        const payment = updated.payments.reduce((m, p) => (!m || p.id > m.id ? p : m), null)
        return `已记录还款：${updated.name} | ${payment.date} | 总额 ¥${payment.amount.toFixed(2)} = 本金 ¥${payment.principal.toFixed(2)} + 利息 ¥${payment.interest.toFixed(2)}（利息分类: ${payment.interestCategory}）\n剩余未偿本金: ¥${updated.outstanding.toFixed(2)}${updated.outstanding <= 0.005 ? '（已结清）' : ''}\n本金部分为负债减少不计消费；利息已计入支出。`
      }

      case 'delete_fixed_asset_loan_payment': {
        const data = this.dbService.listFixedAssetsData()
        const target = data.loans.flatMap(l => l.payments).find(p => p.id === Number(args.payment_id))
        if (!target) throw new Error(`还款记录ID ${args.payment_id} 不存在`)
        const next = this.dbService.deleteFixedAssetLoanPayment(target.id)
        const loan = next.loans.find(l => l.id === target.loanId)
        return `已删除还款记录：${loan ? loan.name : ''} | ${target.date} ¥${target.amount.toFixed(2)}，已回滚本金转账与利息支出流水`
      }

      default:
        throw new Error(`未知工具: ${name}`)
    }
  }

  async connect(transport) {
    await this.server.connect(transport)
  }

  async start() {
    const transport = new StdioServerTransport()
    await this.server.connect(transport)
    console.error('[MCP] Server started on stdio')
  }
}

module.exports = { McpServerService }
