// 学习记录库页面逻辑（学科管理 + 搜索 + 列表展示）

// DOM 元素
const recordsListEl = document.getElementById('records-list');
const emptyStateEl = document.getElementById('empty-state');
const totalRecordsEl = document.getElementById('total-records');
const totalSubjectsEl = document.getElementById('total-subjects');
const latestDateEl = document.getElementById('latest-date');
const backBtn = document.getElementById('back-btn');
const subjectsListEl = document.getElementById('subjects-list');
const addSubjectBtn = document.getElementById('add-subject-btn');
const searchInput = document.getElementById('search-input');
const sectionTitleEl = document.getElementById('section-title-text');

// 状态
let allRecords = [];
let subjects = [];
let selectedSubjectId = 'all'; // 'all' 或具体 subject.id
let searchKeyword = '';

// 初始化
async function init() {
  backBtn.addEventListener('click', () => {
    window.close();
  });

  addSubjectBtn.addEventListener('click', onAddSubject);
  searchInput.addEventListener('input', (e) => {
    searchKeyword = e.target.value.trim();
    applyFiltersAndRender();
  });

  subjectsListEl.addEventListener('click', onSubjectsListClick);

  await loadData();
}

// 加载记录和学科
async function loadData() {
  try {
    const result = await chrome.storage.local.get(['records', 'subjects']);
    allRecords = result.records || [];
    subjects = result.subjects || [];

    // 不再自动创建默认学科，完全由用户管理
    updateStats(allRecords);

    renderSubjects();
    applyFiltersAndRender();
  } catch (error) {
    console.error('加载记录失败:', error);
    showError('加载记录失败，请刷新页面');
  }
}

// 更新统计信息
function updateStats(records) {
  totalRecordsEl.textContent = records.length;
  
  // 计算学科数量（根据 subjects 数组）
  const validSubjects = subjects || [];
  totalSubjectsEl.textContent = validSubjects.length;
  
  // 最近保存日期（兼容 createdAt / date）
  if (records.length > 0) {
    const latest = records.reduce((latest, record) => {
      const dateValue = record.createdAt || record.date || '';
      if (!latest) return dateValue;
      return dateValue > latest ? dateValue : latest;
    }, '');
    latestDateEl.textContent = latest || '-';
  } else {
    latestDateEl.textContent = '-';
  }
}

// 渲染学科列表
function renderSubjects() {
  if (!subjectsListEl) return;

  subjectsListEl.innerHTML = '';

  // 特殊项：全部
  const allItem = document.createElement('li');
  allItem.className = 'subject-item' + (selectedSubjectId === 'all' ? ' active' : '');
  allItem.dataset.id = 'all';
  allItem.innerHTML = `
    <div class="subject-main">
      <span class="subject-name">全部</span>
    </div>
    <div class="subject-meta">
      <span class="subject-count">${allRecords.length}</span>
    </div>
  `;
  subjectsListEl.appendChild(allItem);

  // 排序学科
  const sortedSubjects = [...subjects].sort((a, b) => {
    const orderA = typeof a.order === 'number' ? a.order : 0;
    const orderB = typeof b.order === 'number' ? b.order : 0;
    return orderA - orderB;
  });

  sortedSubjects.forEach((sub) => {
    const count = allRecords.filter((r) => getSubjectIdForRecord(r) === sub.id).length;
    const item = document.createElement('li');
    item.className = 'subject-item' + (selectedSubjectId === sub.id ? ' active' : '');
    item.dataset.id = sub.id;
    item.innerHTML = `
      <div class="subject-main">
        <span class="subject-dot" style="background-color: ${sub.color || '#0052d9'}"></span>
        <span class="subject-name">${escapeHtml(sub.name)}</span>
      </div>
      <div class="subject-meta">
        <span class="subject-count">${count}</span>
        <button class="subject-actions-btn" data-action="rename" title="重命名学科">✏</button>
        <button class="subject-actions-btn" data-action="delete" title="删除学科">🗑</button>
      </div>
    `;
    subjectsListEl.appendChild(item);
  });
}

// 学科列表点击处理（选择 / 重命名 / 删除）
function onSubjectsListClick(event) {
  const target = event.target;
  const item = target.closest('.subject-item');
  if (!item) return;
  const subjectId = item.dataset.id;

  // 操作按钮
  const action = target.dataset.action;
  if (action === 'rename' && subjectId !== 'all') {
    onRenameSubject(subjectId);
    event.stopPropagation();
    return;
  }
  if (action === 'delete' && subjectId !== 'all') {
    onDeleteSubject(subjectId);
    event.stopPropagation();
    return;
  }

  // 选择学科过滤
  selectedSubjectId = subjectId;
  updateSectionTitle();
  renderSubjects();
  applyFiltersAndRender();
}

// 新建学科
async function onAddSubject() {
  const name = window.prompt('请输入学科名称（例如：政治学、统计学）');
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;

  // 重名检测
  const exists = subjects.some((s) => s.name === trimmed);
  if (exists) {
    window.alert('已存在同名学科');
    return;
  }

  const now = new Date().toISOString();
  const maxOrder = subjects.reduce((max, s) => (typeof s.order === 'number' && s.order > max ? s.order : max), 0);
  const newSubject = {
    id: 'sub_' + Date.now().toString(),
    name: trimmed,
    color: '#0052d9',
    order: maxOrder + 1,
    createdAt: now
  };

  subjects.push(newSubject);
  await chrome.storage.local.set({ subjects });

  selectedSubjectId = newSubject.id;
  updateSectionTitle();
  renderSubjects();
  applyFiltersAndRender();
}

// 重命名学科
async function onRenameSubject(subjectId) {
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return;

  const name = window.prompt('请输入新的学科名称', subject.name);
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;

  // 重名检测
  const exists = subjects.some((s) => s.id !== subjectId && s.name === trimmed);
  if (exists) {
    window.alert('已存在同名学科');
    return;
  }

  const oldName = subject.name;
  subject.name = trimmed;

  // 更新记录中 subjectName 与老数据中的 subject 字段
  allRecords = allRecords.map((record) => {
    const subjectIdOfRecord = record.subjectId;
    const subjectNameOfRecord = record.subjectName || record.subject;

    if (subjectIdOfRecord === subjectId || subjectNameOfRecord === oldName) {
      return {
        ...record,
        subjectId: subjectId,
        subjectName: trimmed
      };
    }
    return record;
  });

  await chrome.storage.local.set({ subjects, records: allRecords });

  renderSubjects();
  applyFiltersAndRender();
}

// 删除学科（将其记录移动到“未分类”）
async function onDeleteSubject(subjectId) {
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return;

  if (!window.confirm(`确定要删除学科 "${subject.name}" 吗？该学科下的记录将移动到“未分类”。`)) {
    return;
  }

  // 删除学科时：
  // - 记录保留原有 subjectName，方便用户看到历史归属
  // - 清空 subjectId，表示当前没有有效学科（可后续手动重新分类）
  allRecords = allRecords.map((record) => {
    if (getSubjectIdForRecord(record) === subjectId) {
      const name = record.subjectName || record.subject;
      return {
        ...record,
        subjectId: null,
        subjectName: name || null
      };
    }
    return record;
  });

  // 删除学科
  subjects = subjects.filter((s) => s.id !== subjectId);


  await chrome.storage.local.set({ subjects, records: allRecords });

  // 如果当前选中的学科被删，回到全部
  if (selectedSubjectId === subjectId) {
    selectedSubjectId = 'all';
  }

  updateSectionTitle();
  renderSubjects();
  applyFiltersAndRender();
}

// 根据记录推断学科 id（兼容老数据）
function getSubjectIdForRecord(record) {
  if (record.subjectId) return record.subjectId;

  const name = record.subjectName || record.subject;
  if (name) {
    const matched = subjects.find((s) => s.name === name);
    if (matched) return matched.id;
  }

  // 如果没有匹配到学科 id，则返回一个特殊值，表示“无学科”
  return '__no_subject__';
}


// 应用筛选和搜索
function applyFiltersAndRender() {
  let filtered = [...allRecords];

  if (selectedSubjectId !== 'all') {
    filtered = filtered.filter((record) => getSubjectIdForRecord(record) === selectedSubjectId);
  }

  if (searchKeyword) {
    const kw = searchKeyword.toLowerCase();
    filtered = filtered.filter((record) => {
      const title = (record.title || '').toLowerCase();
      const subjectName = (record.subjectName || record.subject || '').toLowerCase();
      const tagsText = Array.isArray(record.tags) ? record.tags.join(' ').toLowerCase() : '';
      const summary = (record.summary || '').toLowerCase();
      return (
        title.includes(kw) ||
        subjectName.includes(kw) ||
        tagsText.includes(kw) ||
        summary.includes(kw)
      );
    });
  }

  renderRecords(filtered);
}

// 更新右侧标题
function updateSectionTitle() {
  if (!sectionTitleEl) return;
  if (selectedSubjectId === 'all') {
    sectionTitleEl.textContent = '全部学习记录';
    return;
  }
  if (selectedSubjectId === '__no_subject__') {
    sectionTitleEl.textContent = '未分类 · 学习记录';
    return;
  }
  const sub = subjects.find((s) => s.id === selectedSubjectId);
  if (sub) {
    sectionTitleEl.textContent = `${sub.name} · 学习记录`;
  } else {
    sectionTitleEl.textContent = '全部学习记录';
  }
}


// 渲染记录列表
function renderRecords(records) {
  if (records.length === 0) {
    emptyStateEl.style.display = 'block';
    recordsListEl.innerHTML = '';
    recordsListEl.appendChild(emptyStateEl);
    return;
  }
  
  emptyStateEl.style.display = 'none';
  
  // 按日期倒序排序（使用 createdAt 或 date）
  const sortedRecords = [...records].sort((a, b) => {
    const dateA = a.createdAt || a.date || '';
    const dateB = b.createdAt || b.date || '';
    return dateB.localeCompare(dateA);
  });
  
  const fragment = document.createDocumentFragment();
  
  sortedRecords.forEach((record) => {
    const recordCard = createRecordCard(record);
    fragment.appendChild(recordCard);
  });
  
  recordsListEl.innerHTML = '';
  recordsListEl.appendChild(fragment);
}

// 创建单个记录卡片（兼容老字段）
function createRecordCard(record) {
  const card = document.createElement('div');
  card.className = 'record-card';
  card.dataset.id = record.id;

  const subjectName = record.subjectName || record.subject || '未分类';
  const dateValue = record.createdAt || record.date || '-';
  const summary = record.summary || '暂无摘要';
  const tags = Array.isArray(record.tags) ? record.tags : [];

  const tagsHtml =
    tags.length > 0
      ? `<div style="margin-top: 6px; font-size: 12px; color: #666;">标签：${tags
          .map((t) => `<span style='display:inline-block;margin-right:4px;'>${escapeHtml(t)}</span>`)
          .join('')}</div>`
      : '';
  
  card.innerHTML = `
    <div class="record-header">
      <div>
        <div class="record-title">${escapeHtml(record.title || '未命名记录')}</div>
        <span class="record-subject">${escapeHtml(subjectName)}</span>
        ${tagsHtml}
      </div>
      <div class="record-meta">
        <span>${escapeHtml(record.source || '')}</span>
        <span>${escapeHtml(dateValue)}</span>
      </div>
    </div>
    <div class="record-summary">${escapeHtml(summary)}</div>
    <div class="record-actions">
      <button class="action-btn open-btn" data-url="${escapeHtml(record.url || '')}">打开原对话</button>
      <button class="action-btn delete-btn" data-id="${record.id}">删除</button>
    </div>
  `;
  
  // 添加事件监听
  const openBtn = card.querySelector('.open-btn');
  const deleteBtn = card.querySelector('.delete-btn');
  
  openBtn.addEventListener('click', () => {
    if (record.url) {
      chrome.tabs.create({ url: record.url });
    }
  });
  
  deleteBtn.addEventListener('click', async () => {
    if (confirm('确定要删除这条记录吗？')) {
      await deleteRecord(record.id);
    }
  });
  
  return card;
}

// 删除记录
async function deleteRecord(recordId) {
  try {
    const result = await chrome.storage.local.get('records');
    const records = result.records || [];
    
    const updatedRecords = records.filter((r) => r.id !== recordId);
    await chrome.storage.local.set({ records: updatedRecords });

    allRecords = updatedRecords;
    updateStats(allRecords);
    renderSubjects();
    applyFiltersAndRender();
  } catch (error) {
    console.error('删除记录失败:', error);
    alert('删除失败，请重试');
  }
}

// 显示错误信息
function showError(message) {
  recordsListEl.innerHTML = `
    <div style="text-align: center; padding: 40px; color: #dc3545;">
      <h3>错误</h3>
      <p>${message}</p>
      <button onclick="location.reload()" style="margin-top: 10px;">重试</button>
    </div>
  `;
}

// 简单的 HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : text;
  return div.innerHTML;
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', init);