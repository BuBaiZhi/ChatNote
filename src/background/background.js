// Background script

// 初始化插件设置（不再预置学科，由用户自己管理学科）
chrome.runtime.onInstalled.addListener(async () => {
  console.log("AI学习记录助手已安装");

  try {
    const result = await chrome.storage.local.get(["subjects", "settings"]);
    const subjects = result.subjects || []; // 不做任何预置
    let settings = result.settings || {};

    if (!settings || Object.keys(settings).length === 0) {
      settings = {
        lastUsedSubjectId: null,
        pinnedSubjectIds: [],
        viewMode: "list"
      };
    }

    await chrome.storage.local.set({ subjects, settings });
  } catch (error) {
    console.error("初始化设置失败:", error);
  }
});
