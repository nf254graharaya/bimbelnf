(function (global) {
  const DUMMY_STUDENTS = [
    { nomor_nf: '254-26-12345', nama: 'AHMAD FAUZI', no_wa: '081234567801', kelas: 'X-A', qr: '254-26-12345 AHMAD FAUZI' },
    { nomor_nf: '254-26-12346', nama: 'AISYAH ZAHRA HUMAIRA', no_wa: '081234567802', kelas: 'X-A', qr: '254-26-12346 AISYAH ZAHRA HUMAIRA' },
    { nomor_nf: '254-26-12347', nama: 'MUHAMMAD RIZKY PRATAMA', no_wa: '081234567803', kelas: 'X-B', qr: '254-26-12347 MUHAMMAD RIZKY PRATAMA' },
    { nomor_nf: '254-26-12348', nama: 'NADIA PUTRI AZZAHRA', no_wa: '081234567804', kelas: 'X-B', qr: '254-26-12348 NADIA PUTRI AZZAHRA' },
    { nomor_nf: '254-26-12349', nama: 'FAJAR MAULANA', no_wa: '081234567805', kelas: 'XI-IPA-1', qr: '254-26-12349 FAJAR MAULANA' },
    { nomor_nf: '254-26-12350', nama: 'ZAHRA KHAIRUNNISA', no_wa: '081234567806', kelas: 'XI-IPA-1', qr: '254-26-12350 ZAHRA KHAIRUNNISA' }
  ];

  const DEFAULT_HOURS = [
    { kelas: 'X-A', jam_masuk: '07:00' },
    { kelas: 'X-B', jam_masuk: '07:00' },
    { kelas: 'XI-IPA-1', jam_masuk: '07:15' },
    { kelas: 'XI-IPS-1', jam_masuk: '07:15' },
    { kelas: 'XII-IPA-1', jam_masuk: '07:30' },
    { kelas: 'XII-IPS-1', jam_masuk: '07:30' }
  ];

  function normNf(v) { return String(v || '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase(); }
  function formatNfAutoDash(val) {
    const d = String(val || '').replace(/[^0-9]/g, '').slice(0, 10);
    if (d.length > 5) return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
    if (d.length > 3) return d.slice(0, 3) + '-' + d.slice(3);
    return d;
  }

  function calcLateText(hhmm, batas) {
    const p1 = String(hhmm || '00:00').split(':').map(Number);
    const p2 = String(batas || '07:00').split(':').map(Number);
    const diff = (p1[0] * 60 + p1[1]) - (p2[0] * 60 + p2[1]);
    if (diff <= 0) return '';
    if (diff < 60) return `terlambat ${diff} menit`;
    const jam = Math.floor(diff / 60), mnt = diff % 60;
    return mnt > 0 ? `terlambat ${jam} jam ${mnt} menit` : `terlambat ${jam} jam`;
  }
  function formatTanggalIndo(dateObj) {
    const d = dateObj || new Date();
    return d.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  }
  function buildWaMessage(st, statusLabel, emoji, tanggal, waktu, ket) {
    const namaTitle = st.nama.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    return `*Assalamu'alaikum Wr. Wb.*\nYth. Orang Tua/Wali dari *${namaTitle}*,\n\nInformasi kehadiran ananda di *Bimbel NF*:\n- *Nomor NF:* ${st.nomor_nf}\n- *Nama:* ${namaTitle}\n- *Kelas:* ${st.kelas}\n- *Status:* ${emoji} *${statusLabel}*\n- *Waktu:* ${tanggal} pukul ${waktu} WIB\n- *Keterangan:* ${ket}\n\nTerima kasih atas perhatian Bapak/Ibu.\n*Wassalamu'alaikum Wr. Wb.*`;
  }

  function getStore(key, fallback) {
    try { const raw = localStorage.getItem('nf_presensi_v3_' + key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function setStore(key, val) {
    try { localStorage.setItem('nf_presensi_v3_' + key, JSON.stringify(val)); } catch (e) {}
  }

  async function callGas(action, payload = {}) {
    const url = (global.NF_CONFIG && global.NF_CONFIG.GAS_WEBAPP_URL) || '';
    if (!url) return demoHandler(action, payload);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...payload })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Terjadi kesalahan pada server GAS.');
    return json.data;
  }

  function demoHandler(action, p) {
    const students = getStore('students', DUMMY_STUDENTS);
    const attendance = getStore('attendance', []);
    const permissions = getStore('permissions', []);
    const classHours = getStore('class_hours', DEFAULT_HOURS);
    const waLogs = getStore('wa_logs', []);
    const settings = getStore('settings', {
      PIN_SCANNER: '123456, 654321', PIN_CPANEL: '999999', PASS_SISWA: 'nurulfikri',
      WA_CATALYST_ENDPOINT: 'https://api.catalyst-wa.example.com/v1/messages/send',
      WA_CATALYST_API_KEY: 'DEMO_KEY_CATALYST', WA_CATALYST_SESSION: 'nf-presensi-01',
      JAM_MASUK_DEFAULT: '07:00', NAMA_SEKOLAH: 'Bimbel NF'
    });
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toTimeString().slice(0, 8);

    switch (action) {
      case 'getPublicLinks': return { lokasi_nf: settings.LOKASI_NF || 'Bimbel NF', ig: settings.LINK_IG || '', tiktok: settings.LINK_TIKTOK || '', youtube: settings.LINK_YOUTUBE || '', website: settings.LINK_WEBSITE || '', wa: settings.LINK_WA || '' };
      case 'lookupStudentByNf': {
        const st = students.find(s => normNf(s.nomor_nf) === normNf(p.nomor_nf));
        return st ? { nomor_nf: st.nomor_nf, nama: st.nama, kelas: st.kelas } : null;
      }
      case 'verifyPin': {
        const inp = String(p.pin || '').trim();
        if (p.role === 'cpanel') { if (inp !== String(settings.PIN_CPANEL).trim()) throw new Error('PIN CPanel salah.'); }
        else { const list = String(settings.PIN_SCANNER).split(',').map(x => x.trim()); if (!list.includes(inp)) throw new Error('PIN Scanner salah.'); }
        return { authenticated: true };
      }
      case 'loginSiswa': {
        if (String(p.password || '') !== (settings.PASS_SISWA || 'nurulfikri')) throw new Error('Password salah.');
        const st = students.find(s => normNf(s.nomor_nf) === normNf(p.nomor_nf));
        if (!st) throw new Error('Nomor NF tidak ditemukan.');
        return { student: st, attendance: attendance.filter(a => normNf(a.nomor_nf) === normNf(st.nomor_nf)), permissions: permissions.filter(x => normNf(x.nomor_nf) === normNf(st.nomor_nf)) };
      }
      case 'searchStudentsLive': {
        const q = String(p.query || '').trim().toLowerCase();
        if (!q) return [];
        return students.filter(s => s.nama.toLowerCase().includes(q) || s.nomor_nf.toLowerCase().includes(q)).slice(0, 10);
      }
      case 'loginOrtu': {
        const raw = String(p.qr || p.nomor_nf || '').trim();
        const nfPart = normNf(raw.split(/\s+/)[0]);
        const st = students.find(s => s.qr.toUpperCase() === raw.toUpperCase() || normNf(s.nomor_nf) === nfPart);
        if (!st) throw new Error('Data siswa tidak ditemukan.');
        if (String(p.pin4 || '').trim() !== st.no_wa.replace(/[^0-9]/g, '').slice(-4)) throw new Error('PIN 4 digit akhir Nomor WA tidak sesuai.');
        return { student: st, attendance: attendance.filter(a => normNf(a.nomor_nf) === normNf(st.nomor_nf)), permissions: permissions.filter(x => normNf(x.nomor_nf) === normNf(st.nomor_nf)) };
      }
      case 'updateParentWa': {
        const idx = students.findIndex(s => normNf(s.nomor_nf) === normNf(p.nomor_nf));
        if (idx < 0) throw new Error('Siswa tidak ditemukan.');
        students[idx].no_wa = String(p.no_wa).trim();
        setStore('students', students);
        return { updated: true, no_wa: students[idx].no_wa };
      }
      case 'getStudents': return students;
      case 'addStudent': {
        const nf = formatNfAutoDash(p.nomor_nf);
        const nama = String(p.nama || '').trim().toUpperCase();
        students.push({ nomor_nf: nf, nama, no_wa: p.no_wa, kelas: p.kelas, qr: `${nf} ${nama}` });
        setStore('students', students); return { nomor_nf: nf };
      }
      case 'updateStudent': {
        const idx = students.findIndex(s => normNf(s.nomor_nf) === normNf(p.old_nomor_nf || p.nomor_nf));
        if (idx < 0) throw new Error('Siswa tidak ditemukan.');
        const nf = formatNfAutoDash(p.nomor_nf);
        const nama = String(p.nama || '').trim().toUpperCase();
        students[idx] = { nomor_nf: nf, nama, no_wa: p.no_wa, kelas: p.kelas, qr: `${nf} ${nama}` };
        setStore('students', students); return { updated: true };
      }
      case 'bulkImportStudents': {
        let added = 0;
        (p.rows || []).forEach(r => {
          const nf = formatNfAutoDash(r.nomor_nf);
          const nama = String(r.nama || '').trim().toUpperCase();
          if (nf && nama && !students.find(s => normNf(s.nomor_nf) === normNf(nf))) {
            students.push({ nomor_nf: nf, nama, no_wa: r.no_wa || '', kelas: r.kelas || '', qr: `${nf} ${nama}` });
            added++;
          }
        });
        setStore('students', students); return { added };
      }
      case 'deleteStudent': { if (p.confirm !== true && String(p.confirm) !== 'true') throw new Error('Konfirmasi penghapusan diperlukan.'); setStore('students', students.filter(s => normNf(s.nomor_nf) !== normNf(p.nomor_nf))); return { deleted: true }; }
      case 'getClassHours': return classHours;
      case 'saveClassHours': setStore('class_hours', p.hours || []); return p.hours || [];
      case 'scanAttendance': {
        const raw = String(p.qr || p.nomor_nf || '').trim();
        const code = normNf(raw.split(/\s+/)[0]);
        const st = students.find(s => s.qr.toUpperCase() === raw.toUpperCase() || normNf(s.nomor_nf) === code);
        if (!st) throw new Error('Siswa tidak ditemukan: ' + raw);
        const dupIdx = attendance.findIndex(a => a.tanggal === today && normNf(a.nomor_nf) === normNf(st.nomor_nf));
        const dup = dupIdx >= 0 ? attendance[dupIdx] : null;
        const isIzinUpdate = dup && (dup.status === 'TELAT MASUK' || dup.status === 'TIDAK MASUK');
        if (dup && !isIzinUpdate) return { duplicate: true, student: st, ...dup };
        const hObj = classHours.find(c => c.kelas.toUpperCase() === st.kelas.toUpperCase());
        const batas = (hObj && hObj.jam_masuk) || settings.JAM_MASUK_DEFAULT || '07:00';
        const isHadir = nowTime.slice(0, 5) <= batas;
        const status = isHadir ? 'HADIR' : 'TERLAMBAT';
        const lateText = isHadir ? '' : calcLateText(nowTime.slice(0, 5), batas);
        const batasInfo = lateText ? `Batas: ${batas}, ${lateText}` : `Batas: ${batas}`;
        const ket = p.keterangan || (isIzinUpdate ? `Sudah izin ${dup.status}, scan tiba pukul ${nowTime.slice(0, 5)} WIB (${batasInfo})` : `Scan masuk pukul ${nowTime.slice(0, 5)} WIB (${batasInfo})`);
        const msg = buildWaMessage(st, status, isHadir ? '✅' : '⚠️', formatTanggalIndo(new Date()), nowTime, ket);
        const rec = { id: 'PRS-' + Date.now(), tanggal: today, waktu: nowTime, nomor_nf: st.nomor_nf, nama: st.nama, kelas: st.kelas, status, wa_status: 'Terkirim (Simulasi)', keterangan: ket };
        if (isIzinUpdate) attendance[dupIdx] = rec; else attendance.unshift(rec);
        waLogs.unshift({ timestamp: `${today} ${nowTime}`, phone: st.no_wa, nama: st.nama, jenis: status, pesan: msg, http_code: '200 (Demo)', respon: 'OK' });
        setStore('attendance', attendance); setStore('wa_logs', waLogs);
        return { duplicate: false, student: st, ...rec, wa_preview: msg };
      }
      case 'getAttendance': return attendance;
      case 'submitPermission': {
        const st = students.find(s => normNf(s.nomor_nf) === normNf(p.nomor_nf));
        if (!st) throw new Error('Siswa tidak ditemukan.');
        const jenis = String(p.jenis || 'Tidak Masuk').toUpperCase();
        const emoji = jenis === 'TERLAMBAT' ? '⚠️' : (jenis === 'PULANG CEPAT' ? '🏠' : '📝');
        const ket = `${p.sumber || 'Siswa'}: ${p.alasan || '-'}`;
        const msg = buildWaMessage(st, jenis, emoji, formatTanggalIndo(new Date()), nowTime, ket);
        const rec = { id_izin: 'IZN-' + Date.now(), timestamp: `${today} ${nowTime}`, tanggal: today, nomor_nf: st.nomor_nf, nama: st.nama, kelas: st.kelas, jenis: p.jenis, alasan: p.alasan, sumber: p.sumber || 'Siswa' };
        permissions.unshift(rec);
        attendance.unshift({ id: 'PRS-' + Date.now(), tanggal: today, waktu: nowTime, nomor_nf: st.nomor_nf, nama: st.nama, kelas: st.kelas, status: jenis, wa_status: 'Terkirim (Simulasi)', keterangan: ket });
        waLogs.unshift({ timestamp: `${today} ${nowTime}`, phone: st.no_wa, nama: st.nama, jenis, pesan: msg, http_code: '200 (Demo)', respon: 'OK' });
        setStore('permissions', permissions); setStore('attendance', attendance); setStore('wa_logs', waLogs);
        return { ...rec, wa_preview: msg };
      }
      case 'getPermissions': return p.nomor_nf ? permissions.filter(x => normNf(x.nomor_nf) === normNf(p.nomor_nf)) : permissions;
      case 'getSettings': return settings;
      case 'saveSettings': setStore('settings', p.settings); return p.settings;
      case 'getWaLogs': return waLogs;
      default: return {};
    }
  }

  global.NFApi = { call: callGas, formatNfAutoDash, buildWaMessage, isLive: () => Boolean(global.NF_CONFIG && global.NF_CONFIG.GAS_WEBAPP_URL) };
})(window);
