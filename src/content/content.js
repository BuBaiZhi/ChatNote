// 核心逻辑：分析元宝页面的 DOM 结构并抓取信息

// 从聊天内容中尽量猜一个有意义的标题（性能优先）
function guessTitleFromChat() {
  try {
    const root = document.querySelector('main') || document.body;
    if (!root) return '';

    const nodes = root.querySelectorAll('p, div, h1, h2, h3');
    const maxScan = 200; // 最多看前 200 个节点，避免卡顿
    let count = 0;
    let fallback = '';

    for (const el of nodes) {
      if (count++ > maxScan) break;
      const text = (el.innerText || '').trim();
      if (!text) continue;
      if (text.length < 4 || text.length > 50) continue;

      // 记录一个备选标题：第一句中等长度的正文
      if (!fallback && text.length >= 6 && text.length <= 30) {
        if (!/登录|注册|反馈|更多功能/.test(text)) {
          fallback = text;
        }
      }

      // 更像提问/主题的句子，优先返回
      if (/[？?]/.test(text) || /是什么|如何|怎么|为什么|总结|概述/.test(text)) {
        if (/登录|注册|反馈|更多功能/.test(text)) continue;
        return text;
      }
    }

    return fallback || '';
  } catch (e) {
    console.warn('guessTitleFromChat error', e);
  }
  return '';
}


function getChatInfo() {
  console.log("AI学习记录助手：正在尝试抓取页面信息...");

  // 1. 标题：优先使用网页标题，如果太泛则尝试从聊天内容里猜
  let title = (document.title || '').trim();
  if (!title || title === '腾讯元宝' || title.length <= 4) {
    const guessed = guessTitleFromChat();
    if (guessed) {
      title = guessed;
    }
  }
  if (!title) {
    title = "未命名记录";
  }

  // 2. URL：直接使用当前地址
  const url = window.location.href;

  // 3. 摘要：暂时不做复杂摘要，后续版本再引入
  const summary = "";

  const data = {
    title,
    url,
    summary,
    source: "腾讯元宝",
    date: new Date().toISOString().split('T')[0]
  };

  console.log("抓取到的数据：", data);
  return data;
}

// 监听来自 popup 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "scrape") {
    const info = getChatInfo();
    sendResponse(info);
  }
});

console.log("AI学习记录助手 Content Script 已加载");
