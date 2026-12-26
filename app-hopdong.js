/* TOOL IPC — Kiểm tra TTĐT, hợp đồng hợp tác: tab trong dự án, trang duyệt, mẫu chuẩn (dùng tiện ích của app.js, app-files.js). */
'use strict';
const HD_ST_CLS = { 'Chờ duyệt': 'sap_han', 'Đã duyệt': 'xong', 'Trả lại': 'qua_han', 'Đã thay bản mới': '' };
const HD_MUC = { 3: ['Nghiêm trọng', 'qua_han'], 2: ['Cần xem', 'sap_han'], 1: ['Nhẹ', ''] };
const HD_LOAI_KHAC = { thieu: 'Bị bỏ so với bản gốc', them: 'Thêm mới', sua: 'Sửa nội dung' };
const DC_ST = { khop: ['Khớp', 'xong'], lech: ['Lệch', 'qua_han'], chua_nhap: ['Dự án chưa nhập', 'sap_han'], khong_doc: ['Không đọc được', ''], khong_co: ['Không có', ''] };
const hdLuc = s => { const [d, t] = String(s || '').split('T'); return d ? `${vn(d)}${t ? ' ' + t.slice(0, 5) : ''}` : ''; };
const hdTag = s => `<span class="tag ${HD_ST_CLS[s] || ''}">${esc(s)}</span>`;

async function hdDownload(id, what, btn) {
  try {
    const r = await withBusy(btn, 'Đang tải…', () => call('hd.download', { id, what }));
    const bin = atob(r.data), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: r.mimeType })), a = document.createElement('a');
    a.href = url; a.download = r.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000);
  } catch (e) { toast(e.message, true); }
}
// Chọn 1 file rồi gọi send(file, base64); hiện trạng thái ở st
function hdPick(btn, types, maxBytes, st, send) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = types.map(t => '.' + t).join(',');
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase(), say = (m, cls) => { st.innerHTML = `<div class="alert ${cls}">${esc(m)}</div>`; };
    if (!types.includes(ext)) return say(`File ${f.name} không đúng loại. Chỉ nhận ${types.join(', ')}.`, 'err');
    if (f.size > maxBytes) return say(`File ${f.name} nặng ${fileSize(f.size)}, tối đa ${fileSize(maxBytes)}.`, 'err');
    say(`Đang gửi và đọc file ${f.name}. Bản scan có thể mất vài phút, đừng đóng trang.`, 'info');
    try { await withBusy(btn, 'Đang gửi…', async () => send(f, await readBase64(f))); } catch (e) { say(e.message, 'err'); }
  };
  inp.click();
}

/* ---------- Tab trong trang dự án ---------- */
async function hdPanel(box, p) {
  box.innerHTML = `<div class="panel"><div class="empty muted">Đang tải…</div></div>`;
  let r; try { r = await call('hd.project', { id: p.id }); } catch (e) { box.innerHTML = `<div class="alert err">${esc(e.message)}</div>`; return; }
  const sec = (loai, title, note, empty, block) => {
    const it = r.items.filter(x => x.loai === loai);
    return `<div class="panel"><div class="panel-h"><h2>${title}</h2>${r.canUpload && !block ? `<div class="actions"><button type="button" class="btn${loai === 'DA_KY' ? ' primary' : ''}" data-up="${loai}">${ico('upload')}Gửi file</button></div>` : ''}</div>
      <div class="panel-b note">${note}</div><div class="hd-st" data-st="${loai}" aria-live="polite"></div>
      ${it.length ? `<ul class="hd-list">${it.map(x => `<li><div class="hd-main"><button type="button" class="linkbtn" data-dl="${esc(x.id)}" title="Tải về">${esc(x.ten)}</button>
        <span class="small muted">${esc(x.tenBoi)} gửi ${hdLuc(x.luc)}${x.tenDuyet ? `, ${esc(x.tenDuyet)} xử lý ${hdLuc(x.duyetLuc)}` : ''}</span>
        ${x.ghiChu ? `<p class="hd-note">Người duyệt: ${esc(x.ghiChu)}</p>` : ''}${x.docDuoc === 'Không' && x.trangThai === 'Chờ duyệt' ? `<p class="hd-note warn">Hệ thống chưa đọc được chữ trong file. Nên gửi lại bản Word hoặc bản scan rõ hơn.</p>` : ''}</div>
        <div class="hd-side">${hdTag(x.trangThai)}${x.xemKQ ? `<a class="btn ghost" href="#/hop-dong/${encodeURIComponent(x.id)}">Xem kết quả</a>` : ''}</div></li>`).join('')}</ul>` : `<div class="panel-b muted">${empty}</div>`}</div>`;
  };
  box.innerHTML = sec('TTDT', 'Thuyết trình đầu tư', `Hệ thống đọc ngày ký, quy mô, port và chi phí đầu tư rồi so với thông tin đã nhập. Nhận ${r.types.TTDT.join(', ')}.`, 'Chưa gửi TTĐT.')
    + sec('DU_THAO', 'HĐHT dự thảo', 'Gửi dự thảo trước khi ký để được duyệt. Nên dùng file Word để đọc chính xác nhất.', 'Chưa gửi dự thảo.')
    + sec('DA_KY', 'HĐHT đã ký', r.coDuThaoDuyet ? 'Dự thảo đã được duyệt. Gửi bản hai bên đã ký.' : 'Gửi được sau khi có dự thảo đã duyệt.', 'Chưa có bản đã ký.', !r.coDuThaoDuyet);
  $$('[data-dl]', box).forEach(b => b.onclick = () => hdDownload(b.dataset.dl, 'file', b));
  $$('[data-up]', box).forEach(b => b.onclick = () => {
    const loai = b.dataset.up;
    hdPick(b, r.types[loai], r.maxBytes, $(`[data-st="${loai}"]`, box), async (f, data) => {
      const k = await call('hd.upload', { maDuAn: p.id, loai, name: f.name, data });
      toast(k.docDuoc ? 'Đã gửi ' + f.name : 'Đã gửi, nhưng hệ thống chưa đọc được chữ trong file', !k.docDuoc);
      if (document.body.contains(box)) await hdPanel(box, p);
    });
  });
}

/* ---------- Trang gửi TTĐT, hợp đồng: chọn dự án rồi gửi ngay ---------- */
const duocGuiHD = P => !!(P.sua && P.xemDuAn && !P.tpVanHanh);
const boDau = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
async function viewGuiHD(Q) {
  if (!duocGuiHD(S.perms)) { location.hash = '#/'; return; }
  if (!S.projects) loadingView();
  const ps = (await loadProjects()).filter(p => p.daXoa !== 'Có'), p = Q.get('da') && ps.find(x => x.id === Q.get('da'));
  const dau = `<div class="page-head"><div><h1>Gửi TTĐT, hợp đồng</h1><p>${p ? 'Hệ thống đọc file và kiểm tra ngay sau khi gửi.' : 'Chọn dự án, sau đó gửi thuyết trình đầu tư (TTĐT) hoặc hợp đồng hợp tác (HĐHT) để kiểm tra.'}</p></div></div>`;
  if (p) {
    view().innerHTML = `${dau}<div class="panel gui-da"><div><b>${esc(p.tenDuAn)}</b><span class="small muted">${esc(mainCode(p))}, PM ${esc(p.tenPM)}</span></div>
      <div class="actions"><a class="btn ghost" href="#/du-an/${encodeURIComponent(p.id)}">Mở dự án</a><a class="btn" href="#/gui-hop-dong">Chọn dự án khác</a></div></div><div id="guiBox"></div>`;
    return hdPanel($('#guiBox'), p);
  }
  view().innerHTML = `${dau}<div class="panel"><div class="filters"><input class="in search" type="search" id="guiQ" placeholder="Tìm theo tên dự án, Mã Inside, chủ đầu tư, PM…" aria-label="Tìm dự án" spellcheck="false" autocomplete="off"><span class="count" id="guiN" aria-live="polite"></span></div><ul class="gui-list" id="guiL"></ul></div>`;
  const kho = ps.slice().sort((a, b) => (a.suaLuc < b.suaLuc ? 1 : -1)).map(x => ({ x, t: boDau([x.tenDuAn, x.maInside, x.id, x.tenCDT, x.tenDVHT, x.tenPM, x.diaChi].join(' ')) }));
  const ve = () => {
    const q = boDau($('#guiQ').value).trim().split(/\s+/).filter(Boolean), kq = kho.filter(o => q.every(w => o.t.includes(w)));
    $('#guiN').textContent = kq.length > 20 ? `${fmtN(kq.length)} dự án, đang hiện 20. Gõ tên để tìm` : `${kq.length} dự án`;
    $('#guiL').innerHTML = kq.length ? kq.slice(0, 20).map(({ x }) => `<li><a href="#/gui-hop-dong?da=${encodeURIComponent(x.id)}"><b>${esc(x.tenDuAn)}</b><span class="small muted">${esc(mainCode(x))}, PM ${esc(x.tenPM)}</span></a></li>`).join('') : '<li class="empty muted">Không tìm thấy dự án phù hợp.</li>';
  };
  $('#guiQ').oninput = ve; ve(); if (window.innerWidth > 760) $('#guiQ').focus();
}

/* ---------- Trang duyệt ---------- */
async function viewHopDong(Q) {
  if (!S.perms.duyetHD) { location.hash = '#/'; return; }
  loadingView();
  const r = await call('hd.list'), st = Q.get('st') || 'cho', cho = r.items.filter(x => x.trangThai === 'Chờ duyệt'), list = st === 'cho' ? cho : r.items;
  view().innerHTML = `<div class="page-head"><div><h1>Duyệt hợp đồng</h1><p>Chỉ người có quyền duyệt hợp đồng thấy trang này.</p></div><div class="actions"><a class="btn" href="#/hop-dong/mau">Mẫu hợp đồng chuẩn (${r.soMau})</a>${duocGuiHD(S.perms) ? `<a class="btn primary" href="#/gui-hop-dong">${ico('upload')}Gửi TTĐT, hợp đồng</a>` : ''}</div></div>
    ${r.soMau ? '' : `<div class="alert warn">Chưa có mẫu HĐHT chuẩn nên hệ thống chưa so được điều khoản. <a href="#/hop-dong/mau">Tải mẫu lên</a></div>`}
    <nav class="tabs" aria-label="Lọc hồ sơ"><a href="#/hop-dong"${st === 'cho' ? ' aria-current="page"' : ''}>Chờ duyệt (${cho.length})</a><a href="#/hop-dong?st=all"${st === 'all' ? ' aria-current="page"' : ''}>Tất cả (${r.items.length})</a></nav>
    <div class="panel">${list.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Dự án</th><th>Hồ sơ</th><th>Người gửi</th><th>Điểm khác</th><th>Trạng thái</th></tr></thead><tbody>
      ${list.map(x => `<tr class="click" data-id="${esc(x.id)}"><td class="name"><a class="rowlink" href="#/hop-dong/${encodeURIComponent(x.id)}"><b>${esc(x.tenDuAn)}</b></a><span>PM ${esc(x.tenPM)}</span></td>
        <td data-l="Hồ sơ">${esc(x.tenLoai)}</td><td data-l="Gửi">${esc(x.tenBoi)}<div class="small muted">${hdLuc(x.luc)}</div></td>
        <td data-l="Điểm khác">${x.docDuoc === 'Không' ? '<span class="tag qua_han">Chưa đọc được</span>' : x.soKhac === '' ? '<span class="muted">Chưa so</span>' : `${x.soKhac}${x.soNang ? ` <span class="tag qua_han">${x.soNang} nghiêm trọng</span>` : ''}`}</td>
        <td data-l="Trạng thái">${hdTag(x.trangThai)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>${st === 'cho' ? 'Không có hồ sơ chờ duyệt' : 'Chưa có hồ sơ nào'}</h3><p>Hồ sơ gửi ở mục <a href="#/gui-hop-dong">Gửi TTĐT, hợp đồng</a> sẽ hiện tại đây.</p></div>`}</div>`;
  $$('tr.click', view()).forEach(t => t.onclick = e => { if (!e.target.closest('a')) location.hash = '#/hop-dong/' + encodeURIComponent(t.dataset.id); });
}
const hdOps = ops => ops.map(o => { const t = esc(o[1]).replace(/ ¶ /g, '<br>'); return o[0] < 0 ? `<del>${t}</del>` : o[0] > 0 ? `<ins>${t}</ins>` : t; }).join(' ');
const hdVal = (x, v) => v === '' ? '' : x.t === 'date' ? vn(v) : x.t === 'pct' ? IPC.pctText(v) : x.t === 'so' ? Number(v).toLocaleString('vi-VN') : v;

async function viewHopDongCT(id, data) {
  if (!data) loadingView();
  const r = data || await call('hd.detail', { id }), it = r.item, k = r.kq, s = k.ss, P = S.perms, ky = it.loai === 'DA_KY', luu = it.loai !== 'DU_THAO' && r.choDuyet;
  const dem = [3, 2, 1].map(m => s ? s.muc.filter(x => x.mucDo === m).length : 0);
  const input = x => { // bản có nhiều pháp nhân (liên danh): điền sẵn pháp nhân đầu tiên
    const v = x.file === '' ? '' : x.k === 'mstDVHT' ? String(x.file).split('; ')[0] : x.t === 'pct' ? IPC.pctText(x.file) : x.file;
    if (x.k === 'donViFix') return `<select class="in" name="donViFix" aria-label="${esc(x.l)} lưu vào dự án"><option value="">— Chọn —</option>${IPC.LISTS.donViFix.map(o => `<option${o === x.file ? ' selected' : ''}>${o}</option>`).join('')}</select>`;
    return `<input class="in" name="${x.k}" aria-label="${esc(x.l)} lưu vào dự án" ${x.t === 'date' ? 'type="date"' : x.t === 'so' || x.t === 'pct' ? 'inputmode="decimal"' : ''} value="${esc(x.t === 'so' ? String(v).replace('.', ',') : v)}" autocomplete="off">`;
  };
  view().innerHTML = `<a class="back" href="${P.duyetHD ? '#/hop-dong' : '#/du-an/' + encodeURIComponent(it.maDuAn) + '?tab=hd'}">${ico('back')}${P.duyetHD ? 'Duyệt hợp đồng' : 'Quay lại dự án'}</a>
    <div class="detail-head"><div><h1>${esc(it.tenLoai)}: ${esc(it.tenDuAn)}</h1>
      <div class="codes">${hdTag(it.trangThai)}<span>${esc(it.tenBoi)} gửi ${hdLuc(it.luc)}</span><a href="#/du-an/${encodeURIComponent(it.maDuAn)}">Mở dự án</a></div>
      ${it.ghiChu ? `<div class="codes">Ghi chú người duyệt: ${esc(it.ghiChu)}</div>` : ''}</div>
      <div class="actions"><button type="button" class="btn" id="hdDl">${ico('down')}Tải file</button></div></div>
    ${k.loi ? `<div class="alert err"><b>Chưa đọc được file.</b> ${esc(k.loi)}</div>` : ''}
    ${k.luuY.length ? `<div class="alert warn">${k.luuY.length > 1 ? `<ul>${k.luuY.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : esc(k.luuY[0])}</div>` : ''}
    ${r.doiChieu.length ? `<form class="panel" id="hdF"><div class="panel-h"><h2>Thông tin đọc được từ file</h2></div><div class="tw"><table class="t cards"><thead><tr><th>Thông tin</th><th>Trong file</th><th>Đang có trên dự án</th><th>Kết quả</th>${luu ? '<th>Lưu vào dự án</th>' : ''}</tr></thead><tbody>
      ${r.doiChieu.map(x => `<tr><td class="name"><b>${esc(x.l)}</b></td><td data-l="Trong file">${esc(hdVal(x, x.file)) || `<span class="muted">${x.st === 'khong_co' ? '—' : 'Không đọc được'}</span>`}</td><td data-l="Trên dự án">${esc(hdVal(x, x.da)) || '<span class="muted">Chưa nhập</span>'}</td>
        <td data-l="Kết quả"><span class="tag ${DC_ST[x.st][1]}">${DC_ST[x.st][0]}</span></td>${luu ? `<td data-l="Lưu">${input(x)}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      ${luu ? '<div class="panel-b note">Sửa lại nếu hệ thống đọc sai. Ô để trống thì giữ nguyên giá trị trên dự án.</div>' : ''}
      ${k.tiLeCacCau.length ? `<details class="hd-more"><summary>Các câu có tỉ lệ doanh thu trong hợp đồng (${k.tiLeCacCau.length})</summary><ul>${k.tiLeCacCau.map(x => `<li><b>${IPC.pctText(x.v)}</b> ${esc(x.cau)}</li>`).join('')}</ul></details>` : ''}</form>` : ''}
    ${s ? `<div class="panel" id="hdSS"><div class="panel-h"><h2>Điểm khác so với ${esc(k.goc)}</h2></div>
      <div class="panel-b hd-sum"><p>${s.muc.length ? `Có ${s.muc.length} điểm khác.` : 'Không có điểm khác.'} Đã bỏ qua phần thông tin hai bên ký và chữ ký. Đây là kết quả so chữ, pháp chế FTEL vẫn là bên kết luận.</p>
        ${s.muc.length ? `<div class="hd-fl" role="group" aria-label="Lọc theo mức độ">${[3, 2, 1].map((m, i) => `<button type="button" class="btn" data-m="${m}" aria-pressed="${m > 1}"${dem[i] ? '' : ' disabled'}>${HD_MUC[m][0]} (${dem[i]})</button>`).join('')}<span class="hd-key"><del>bị bỏ</del> <ins>thêm vào</ins></span></div>` : ''}</div>
      <ol class="hd-diff"></ol>
      ${s.dien.length ? `<details class="hd-more"><summary>Nội dung điền vào chỗ trống của mẫu (${s.dien.length})</summary><ul>${s.dien.map(x => `<li><span class="muted">${esc(x.truoc)}</span> <b>${esc(x.v)}</b></li>`).join('')}</ul></details>` : ''}</div>` : ''}
    ${r.choDuyet ? `<div class="panel"><div class="panel-h"><h2>Xử lý hồ sơ</h2></div><div class="panel-b">
      <div class="hd-re">${it.loai === 'DU_THAO' ? `<label class="f">Mẫu đối chiếu<select class="in" id="hdMau"><option value="">Tự chọn theo hình thức${it.hinhThuc ? ' ' + esc(it.hinhThuc) : ''}</option>${r.mau.map(m => `<option value="${esc(m.id)}"${m.id === it.mauId ? ' selected' : ''}>${esc(m.ten)} (${esc(m.apDung)})</option>`).join('')}</select></label>` : ''}<button type="button" class="btn" id="hdRe">Đọc và so lại</button></div>
      <label class="f">Ghi chú gửi PM<textarea class="in" id="hdGc" rows="3" placeholder="Bắt buộc khi trả lại"></textarea></label>
      <div id="hdErr" aria-live="polite"></div>
      <div class="actions hd-act"><button type="button" class="btn danger" id="hdTra">Trả lại</button><button type="button" class="btn primary" id="hdOk">${ico('check')}${luu ? 'Duyệt và lưu vào dự án' : 'Duyệt dự thảo'}</button></div></div></div>` : ''}`;
  $('#hdDl').onclick = e => hdDownload(it.id, 'file', e.currentTarget);
  const f = $('#hdF'); if (f) f.onsubmit = e => e.preventDefault();
  if (s && s.muc.length) {
    const btn = $$('[data-m]', view()), draw = () => {
      const on = btn.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => +b.dataset.m), l = s.muc.filter(x => on.includes(x.mucDo));
      $('.hd-diff').innerHTML = l.map(x => `<li class="m${x.mucDo}"><div class="hd-dh"><span class="tag ${HD_MUC[x.mucDo][1]}">${HD_MUC[x.mucDo][0]}</span><b>${esc(x.dieu)}</b><span class="small muted">${HD_LOAI_KHAC[x.loai]}</span></div><p>${hdOps(x.ops)}</p></li>`).join('') || '<li class="muted">Chọn mức độ để xem điểm khác.</li>';
    };
    if (!dem[0] && !dem[1]) btn[2].setAttribute('aria-pressed', 'true');
    btn.forEach(b => b.onclick = () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); draw(); }); draw();
  }
  if (!r.choDuyet) return;
  const err = m => { $('#hdErr').innerHTML = m ? `<div class="alert err">${esc(m)}</div>` : ''; };
  $('#hdRe').onclick = async e => { err(''); try { const d = await withBusy(e.currentTarget, 'Đang đọc…', () => call('hd.reread', { id: it.id, mauId: $('#hdMau') ? $('#hdMau').value : '' })); toast('Đã đọc và so lại'); await viewHopDongCT(id, d); } catch (x) { err(x.message); } };
  const xuLy = async (duyet, btn) => {
    err(''); const ghiChu = $('#hdGc').value.trim(), fields = {};
    if (!duyet && !ghiChu) { err('Nhập lý do trả lại để PM biết cần sửa gì.'); $('#hdGc').focus(); return; }
    if (luu && f) r.doiChieu.forEach(x => { fields[x.k] = f.elements[x.k].value.trim(); });
    if (duyet && ky && !fields.ngayKyHDHT) { err('Nhập ngày ký HĐHT ở bảng thông tin trước khi duyệt.'); if (f) f.elements.ngayKyHDHT.focus(); return; }
    if (duyet && dem[0] && !await confirmDlg('Duyệt hồ sơ', `Hồ sơ còn <b>${dem[0]} điểm khác nghiêm trọng</b>. Bạn vẫn duyệt?`, 'Vẫn duyệt')) return;
    try {
      await withBusy(btn, 'Đang lưu…', async () => {
        let x = await call('hd.review', { id: it.id, duyet, ghiChu, fields });
        if (x.needConfirm) {
          if (!await confirmDlg('Kiểm tra cảnh báo trước khi lưu', `<ul>${x.warnings.map(w => `<li>${esc(w.m)}</li>`).join('')}</ul>`, 'Vẫn lưu')) return;
          x = await call('hd.review', { id: it.id, duyet, ghiChu, fields, confirm: true });
        }
        S.projects = null; toast(duyet ? 'Đã duyệt' : 'Đã trả lại PM'); location.hash = '#/hop-dong';
      });
    } catch (x) { err(x.message); }
  };
  $('#hdOk').onclick = e => xuLy(true, e.currentTarget); $('#hdTra').onclick = e => xuLy(false, e.currentTarget);
}

/* ---------- Mẫu hợp đồng chuẩn ---------- */
async function viewMauHD(msg) {
  if (!S.perms.duyetHD) { location.hash = '#/'; return; }
  loadingView();
  const r = await call('mau.list');
  view().innerHTML = `<a class="back" href="#/hop-dong">${ico('back')}Duyệt hợp đồng</a>
    <div class="page-head"><div><h1>Mẫu hợp đồng chuẩn</h1><p>Mỗi dự thảo được so với mẫu mới nhất đúng hình thức hợp tác. Không có thì dùng mẫu áp dụng cho Tất cả.</p></div></div>
    ${msg ? `<div class="alert info">${esc(msg)}</div>` : ''}
    <div class="panel"><div class="panel-h"><h2>Thêm mẫu</h2></div><div class="panel-b"><form class="hd-re" id="mF"><label class="f">Tên mẫu<input class="in" name="ten" autocomplete="off" placeholder="VD: HĐHT viễn thông 2026"></label>
      <label class="f">Áp dụng cho<select class="in" name="apDung">${r.apDung.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><button class="btn primary" type="submit">${ico('upload')}Chọn file và tải lên</button></form>
      <div id="mSt" aria-live="polite"></div><p class="note">Nên dùng file Word (.docx) sạch, đã chốt mọi chỗ sửa. Chỗ cần điền để dạng …… hoặc [ ] thì hệ thống không tính là khác.</p></div></div>
    <div class="panel">${r.mau.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Tên mẫu</th><th>Áp dụng cho</th><th>Số từ</th><th>Tải lên</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${r.mau.map(m => `<tr><td class="name"><b>${esc(m.ten)}</b><span>${esc(m.tenFile)}</span></td><td data-l="Áp dụng">${esc(m.apDung)}</td><td data-l="Số từ">${Number(m.soTu).toLocaleString('vi-VN')}</td><td data-l="Tải lên">${esc(m.tenBoi)}<div class="small muted">${hdLuc(m.luc)}</div></td>
      <td><div class="actions"><button type="button" class="btn ghost" data-dl="${esc(m.id)}">${ico('down')}Tải về</button><button type="button" class="btn ghost danger" data-del="${esc(m.id)}" data-n="${esc(m.ten)}">Xóa</button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Chưa có mẫu nào</h3><p>Thêm mẫu HĐHT chuẩn để hệ thống bắt đầu so điều khoản.</p></div>`}</div>`;
  $('#mF').onsubmit = e => {
    e.preventDefault(); const f = e.target, ten = f.elements.ten.value.trim();
    if (!ten) { $('#mSt').innerHTML = `<div class="alert err">Nhập tên mẫu trước khi chọn file.</div>`; f.elements.ten.focus(); return; }
    hdPick($('button', f), r.types, r.maxBytes, $('#mSt'), async (file, data) => {
      const k = await call('mau.save', { ten, apDung: f.elements.apDung.value, name: file.name, data });
      toast('Đã thêm mẫu'); await viewMauHD(`Đã đọc mẫu "${ten}": ${k.soTu.toLocaleString('vi-VN')} từ. Phần so sánh bắt đầu từ câu: "${k.batDau.slice(0, 140)}".${k.chuaChot ? ` File còn ${k.chuaChot} chỗ sửa chưa chốt, nên dùng bản sạch.` : ''}${k.scan ? ' Mẫu dạng PDF có thể bị nhận sai chữ, nên thay bằng file Word.' : ''}`);
    });
  };
  $$('[data-dl]', view()).forEach(b => b.onclick = () => hdDownload(b.dataset.dl, 'mau', b));
  $$('[data-del]', view()).forEach(b => b.onclick = async () => {
    if (!await confirmDlg('Xóa mẫu', `Xóa mẫu <b>${esc(b.dataset.n)}</b>? Các hồ sơ đã so trước đó vẫn giữ kết quả.`, 'Xóa mẫu', 'danger')) return;
    try { await call('mau.delete', { id: b.dataset.del }); toast('Đã xóa mẫu'); await viewMauHD(); } catch (e) { toast(e.message, true); }
  });
}
