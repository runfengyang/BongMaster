import { invoke } from './kimi-api'

export const opencodeApi = {
  info: () => invoke('opencode.info', []),
  checkUpdate: () => invoke('opencode.checkUpdate', []),
  update: (version) => invoke('opencode.update', [version]),
  rollback: () => invoke('opencode.rollback', []),
  integrations: () => invoke('opencode.integrations', []),
  credentials: () => invoke('opencode.credentials', []),
  connectKey: (id, key, options) => invoke('opencode.connectKey', [id, key, options || {}]),
  connectOAuth: (id, methodID, options) => invoke('opencode.connectOAuth', [id, methodID, options || {}]),
  oauthStatus: (id, attemptID) => invoke('opencode.oauthStatus', [id, attemptID]),
  oauthComplete: (id, attemptID, code) => invoke('opencode.oauthComplete', [id, attemptID, code]),
  oauthCancel: (id, attemptID) => invoke('opencode.oauthCancel', [id, attemptID]),
  removeCredential: (id) => invoke('opencode.removeCredential', [id]),
  activateCredential: (id) => invoke('opencode.activateCredential', [id]),
  openSkillsFolder: () => invoke('opencode.openSkillsFolder', []),
  skillSources: () => invoke('opencode.skillSources', []),
  customProviders: () => invoke('opencode.customProviders', []),
  saveCustomProvider: (input) => invoke('opencode.saveCustomProvider', [input]),
  removeCustomProvider: (id) => invoke('opencode.removeCustomProvider', [id]),
  fetchModels: (input) => invoke('opencode.fetchModels', [input])
}

export default opencodeApi
