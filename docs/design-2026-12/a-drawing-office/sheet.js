// Drawing-frame furniture shared by the three sheets: zone references in the border.
(function () {
  const sheet = document.querySelector('.sheet');
  if (!sheet) return;
  const make = (cls, labels) => {
    const d = document.createElement('div');
    d.className = 'zones ' + cls;
    d.setAttribute('aria-hidden', 'true');
    labels.forEach((t) => { const s = document.createElement('span'); s.textContent = t; d.appendChild(s); });
    sheet.appendChild(d);
  };
  const nums = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const lets = ['A', 'B', 'C', 'D', 'E', 'F'];
  make('top', nums); make('bottom', nums); make('left', lets); make('right', lets);
})();
