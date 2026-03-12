let currentRecord = null;
let subjects = [];
let settings = {};

// 初始化学科下拉框
const UNCATEGORIZED_ID = '__uncategorized__';

// 渲染弹窗里的学科下拉框（包含内置“未分类”）
function renderSubjectOptions(subjectSelect) {
  if (!subjectSelect) return;

  subjectSelect.innerHTML = '';

  // 内置的“未分类”选项，始终排在第一个
  const uncategorizedOption = document.createElement('option');
  uncategorizedOption.value = UNCATEGORIZED_ID;
  uncategorizedOption.textContent = '未分类';
  subjectSelect.appendChild(uncategorizedOption);

  // 用户自定义学科
  subjects.forEach((sub) => {
    const option = document.createElement('option');
    option.value = sub.id;
    option.textContent = sub.name;
    subjectSelect.appendChild(option);
  });
}

// 初始化学科下拉框
async function initSubjects() {
  const status = document.getElementById('status');
  const subjectSelect = document.getElementById('subject-select');
  if (!subjectSelect) return;

  try {
    const result = await chrome.storage.local.get(['subjects', 'settings']);
    subjects = result.subjects || [];
    settings = result.settings || {};

    renderSubjectOptions(subjectSelect);

    // 默认选中“未分类”
    subjectSelect.value = UNCATEGORIZED_ID;
  } catch (error) {
    console.error('加载学科失败:', error);
    if (status) {
      status.textContent = '学科加载失败，将使用未分类';
      status.style.color = '#d54941';
    }
  }
}


// 在弹窗里新建学科
async function addSubjectInPopup() {
  const status = document.getElementById('status');
  const subjectSelect = document.getElementById('subject-select');
  const name = window.prompt('请输入新的学科名称（例如：政治学、统计学）');
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;

  // 重名检测（基于当前真实 subjects）
  const exists = subjects.some((s) => s.name === trimmed);
  if (exists) {
    window.alert('已存在同名学科');
    return;
  }

  try {
    const now = new Date().toISOString();
    const maxOrder = subjects.reduce(
      (max, s) => (typeof s.order === 'number' && s.order > max ? s.order : max),
      0
    );

    const newSubject = {
      id: 'sub_' + Date.now().toString(),
      name: trimmed,
      color: '#0052d9',
      order: maxOrder + 1,
      createdAt: now
    };

    const updatedSubjects = [...subjects, newSubject];
    subjects = updatedSubjects;

    // 写回真实存储（内置“未分类”不写入 subjects，仅写入用户学科）
    const result = await chrome.storage.local.get(['subjects', 'settings']);
    const storedSubjects = result.subjects || [];
    const settingsFromStore = result.settings || settings || {};

    const mergedSubjects = [...storedSubjects, newSubject];

    await chrome.storage.local.set({ subjects: mergedSubjects, settings: settingsFromStore });

    // 刷新下拉框并选中新建学科
    renderSubjectOptions(subjectSelect);
    subjectSelect.value = newSubject.id;

    if (status) {
      status.textContent = `已创建学科：${trimmed}`;
      status.style.color = '#2ba471';
    }
  } catch (error) {
    console.error('新建学科失败:', error);
    if (status) {
      status.textContent = '新建学科失败，请重试';
      status.style.color = '#d54941';
    }
  }
}


document.addEventListener('DOMContentLoaded', () => {
  initSubjects();
  const addBtn = document.getElementById('add-subject-in-popup');
  if (addBtn) {
    addBtn.addEventListener('click', addSubjectInPopup);
  }
});

document.getElementById('scrape-btn').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = '正在抓取当前对话...';
  
  try {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.url || !tab.url.includes('yuanbao.tencent.com')) {
      status.textContent = '请在腾讯元宝页面使用此插件';
      status.style.color = '#d54941';
      return;
    }

    // 先立即展示基础信息，让用户感受到响应
    const displayArea = document.getElementById('display-area');
    const sourceEl = document.getElementById('source');
    const urlEl = document.getElementById('url');
    const titleInput = document.getElementById('title-input');

    if (displayArea) displayArea.style.display = 'block';
    if (sourceEl) sourceEl.textContent = '腾讯元宝';
    if (urlEl) urlEl.textContent = tab.url;
    if (titleInput && !titleInput.value) {
      titleInput.placeholder = '未命名记录';
    }

    let responded = false;

    // 向 content script 发送消息
    chrome.tabs.sendMessage(tab.id, { action: "scrape" }, (response) => {
      responded = true;

      if (chrome.runtime.lastError) {
        status.textContent = '抓取失败：请刷新元宝页面后再试';
        status.style.color = '#d54941';
        console.error(chrome.runtime.lastError);
        return;
      }

      if (response) {
        currentRecord = response;

        if (titleInput) {
          const t = response.title && response.title.trim();
          if (t) {
            titleInput.value = t;
          }
        }
        if (sourceEl) sourceEl.textContent = response.source || '腾讯元宝';
        if (urlEl && response.url) urlEl.textContent = response.url;
        document.getElementById('save-btn').style.display = 'block';
        
        status.textContent = '抓取成功！可以修改标题、选择学科并填写标签后保存';
        status.style.color = '#2ba471';
      }
    });

    // 超过一定时间仍未响应，给出友好提示
    setTimeout(() => {
      if (!responded) {
        status.textContent = '抓取耗时较长，如长时间无响应可刷新元宝页面后重试';
        status.style.color = '#f59e0b';
      }
    }, 1500);
  } catch (error) {
    status.textContent = '程序错误: ' + error.message;
    status.style.color = '#d54941';
  }
});

// 保存记录
document.getElementById('save-btn').addEventListener('click', async () => {
  if (!currentRecord) return;
  
  const status = document.getElementById('status');
  const subjectSelect = document.getElementById('subject-select');
  const tagsInput = document.getElementById('tags-input');
  const titleInput = document.getElementById('title-input');

  status.textContent = '正在保存...';
  
  try {
    const result = await chrome.storage.local.get(['records', 'settings']);
    const records = result.records || [];
    const currentSettings = result.settings || {};

    if (!subjectSelect || !subjectSelect.value) {
      status.textContent = '请选择学科后再保存';
      status.style.color = '#d54941';
      return;
    }

    const selectedSubjectId = subjectSelect.value;

    let subjectIdForRecord = null;
    let subjectNameForRecord = '未分类';

    if (selectedSubjectId !== UNCATEGORIZED_ID) {
      const subject = subjects.find((s) => s.id === selectedSubjectId);
      if (!subject) {
        status.textContent = '所选学科不存在，请刷新后重试';
        status.style.color = '#d54941';
        return;
      }
      subjectIdForRecord = subject.id;
      subjectNameForRecord = subject.name;
    }

    const tagsText = (tagsInput && tagsInput.value) || '';
    const tags = tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const now = new Date().toISOString();

    // 标题优先使用手动输入，其次使用抓取结果，最后使用自动规则
    let finalTitle = (titleInput && titleInput.value.trim()) || (currentRecord && currentRecord.title) || '';
    if (!finalTitle || finalTitle === '未命名记录') {
      const firstTag = tags[0] || '';
      if (firstTag) {
        finalTitle = `${subjectNameForRecord} · ${firstTag}`;
      } else {
        // 即使没有标签，也给出一个有含义的标题，而不是“未命名”
        finalTitle = `${subjectNameForRecord} · 学习记录`;
      }
    }

    const record = {
      ...currentRecord,
      title: finalTitle,
      id: Date.now().toString(),
      subjectId: subjectIdForRecord,
      subjectName: subjectNameForRecord,
      tags,
      createdAt: now,
      updatedAt: now
    };
    
    records.push(record);

    const newSettings = {
      ...currentSettings,
      lastUsedSubjectId: subjectIdForRecord
    };

    await chrome.storage.local.set({ records, settings: newSettings });
    
    status.textContent = '保存成功！已保存到本地';
    status.style.color = '#2ba471';
    
    // 隐藏保存按钮，避免重复保存
    document.getElementById('save-btn').style.display = 'none';
    
  } catch (error) {
    status.textContent = '保存失败: ' + error.message;
    status.style.color = '#d54941';
  }
});


// 查看记录库
document.getElementById('view-records').addEventListener('click', async () => {
  // 打开记录库页面
  chrome.tabs.create({ url: chrome.runtime.getURL('src/records/records.html') });
});
