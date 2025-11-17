setTimeout(() => {
  // Auto-expand all alternative dropdowns
  document.querySelectorAll('button').forEach(btn => {
    if (btn.textContent.includes('Alternates') && btn.style.display !== 'none') {
      btn.click();
    }
  });

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:20px;right:20px;width:350px;background:white;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.2);z-index:999999;font-family:sans-serif;';
  panel.innerHTML = '<div style="background:#2563eb;color:white;padding:15px;border-radius:12px 12px 0 0;font-weight:bold;">📚 UCLA Classes</div><div id="classes-list" style="padding:15px;max-height:500px;overflow-y:auto;"></div>';
  document.body.appendChild(panel);

  setInterval(() => {
    const courses = [];
    document.querySelectorAll('p').forEach(p => {
      const t = p.textContent.trim();
      if (/^[A-Z0-9]+.*?\s+-\s+.+$/i.test(t) && !courses.includes(t)) courses.push(t);
    });

    document.getElementById('classes-list').innerHTML = courses.length ?
      courses.map(c => `<div style="padding:8px;margin:5px 0;background:#f3f4f6;border-radius:6px;font-size:13px;"><b>${c}</b></div>`).join('') :
      '<div style="color:#999;">No classes found</div>';
  }, 1000);
}, 2000);
