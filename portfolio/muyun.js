(() => {
  // The source sheet has three columns. Put front and profile together on phones.
  const zoom = document.querySelector('.mu-views > button');
  if (zoom) {
    const turns = document.createElement('span');
    turns.className = 'mu-turns';
    turns.setAttribute('aria-hidden', 'true');
    const views = [['正面', 0, 0], ['左侧', 2, 0], ['背面', 1, 0], ['右侧', 0, 1], ['俯视', 1, 1], ['仰视', 2, 1]];
    for (const [title, column, row] of views) {
      const view = document.createElement('span');
      view.textContent = title;
      if (row) view.className = 'lower-row';
      view.style.setProperty('--x', [11.35, 50, 88.7][column] + '%');
      view.style.setProperty('--y', [4.25, 90.5][row] + '%');
      turns.append(view);
    }
    zoom.append(turns);
  }

  const closet = document.querySelector('.mu-closet');
  if (!closet) return;
  const buttons = [...closet.querySelectorAll('button[data-look]')];
  const preview = closet.querySelector('.mu-look');
  const details = {
    blue: '雾蓝睡袍配暖杏眼罩。两只长耳顺着帽檐垂下，保留飞行员最熟悉的蓝橙配色。',
    pink: preview.querySelector('p').textContent,
    honey: '小熊款把垂耳换成两只圆耳朵。焦糖色短绒和浅蜜黄色眼罩，让耳朵的变化更显眼。',
    green: '把脚下的云枕缩小，变成一只白色云朵眼罩。细细的浅棕滚边把它和绿色睡袍分开。',
    lilac: '小星星从淡紫色帽顶散落到衣角。月牙眼罩绣上闭着的眼睛，比小羊先睡着了。',
    butter: '睡袍换成奶油黄，眼罩只在边缘和织带上用一圈浅蓝，像晴空里的一片白云。'
  };
  function select(button) {
    if (button.getAttribute('aria-pressed') === 'true') return;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    preview.dataset.look = button.dataset.look;
    preview.querySelector('h3').textContent = button.textContent;
    preview.querySelector('p').textContent = details[button.dataset.look];
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(button));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3}[event.key];
      const next = buttons[(index + step + buttons.length) % buttons.length];
      next.focus({preventScroll: true});
      select(next);
    });
  });
  closet.hidden = false;
  document.querySelector('.mu-fallback').hidden = true;
})();
