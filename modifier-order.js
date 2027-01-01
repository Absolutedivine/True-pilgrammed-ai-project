// ลำดับคำนวณ modifier ของ Pilgrammed = ลำดับ pairs() ของ Luau
// เกมน่าจะเก็บ mods[ชื่อ] = จำนวน แล้ววนด้วย pairs (อนุมานจากข้อมูล ไม่ได้เห็นโค้ดเกม)

function luauHash(s) {                       // luaS_hash สำหรับชื่อสั้นกว่า 32 ตัว
  let h = s.length;
  for (let i = s.length - 1; i >= 0; i--)
    h = (h ^ (((h << 5) >>> 0) + (h >>> 2) + s.charCodeAt(i))) >>> 0;
  return h;
}

// names = ชื่อ modifier "ตามลำดับที่หย่อนลงหม้อ" (ซ้ำได้) ไม่ใช่ลำดับช่องบนจอ
// คืนค่า = ลำดับที่เกมคำนวณ โดยแต่ละชนิดคิด Long ก่อน Potent
function modifierOrder(names) {
  let nodes = [], free = 0;
  function insert(key) {
    const size = nodes.length;
    let mp = size ? luauHash(key) % size : 0;
    if (size && nodes[mp] === null) { nodes[mp] = key; return; }
    while (free > 0 && nodes[--free] !== null);
    if (!size || nodes[free] !== null) {     // เต็ม: ขยายตาราง แล้วใส่ของเดิมจากท้ายมาหน้า
      const old = nodes;
      nodes = Array(size ? size * 2 : 1).fill(null);
      free = nodes.length;
      for (let i = old.length - 1; i >= 0; i--) if (old[i] !== null) insert(old[i]);
      insert(key);
      return;
    }
    const other = luauHash(nodes[mp]) % size;
    if (other !== mp) { nodes[free] = nodes[mp]; nodes[mp] = key; }  // ตัวเดิมอยู่ผิดบ้าน: ย้ายออก
    else nodes[free] = key;                                         // ตัวเดิมอยู่บ้านตัวเอง: ตัวใหม่ย้าย
  }
  [...new Set(names)].forEach(insert);
  return nodes.filter(n => n !== null);
}

if (typeof module !== 'undefined') module.exports = { modifierOrder, luauHash };

// ตรวจตัวเอง: node modifier-order.js
if (typeof require !== 'undefined' && require.main === module) {
  const N = { S: 'Shrimp', P: 'Pink Slime', M: 'Magma Slime', G: 'Green Slime', V: 'Venom Gland', B: 'Blue Slime' };
  const run = s => modifierOrder([...s].map(c => N[c]))
    .map(n => Object.keys(N).find(k => N[k] === n)).join('');
  // [ลำดับที่ใส่, ลำดับที่คำนวณ] จากค่าที่วัดในเกม
  for (const [put, want] of [['PM', 'PM'], ['SP', 'SP'], ['VG', 'GV'], ['BG', 'GB'], ['PGMB', 'MGPB'], ['PGSV', 'SGPV'], ['MBSV', 'SVMB']])
    console.assert(run(put) === want, put, run(put), want);
  console.log('self-check done');
}
