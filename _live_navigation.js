(() => {
  const header = document.querySelector('.ag-header-1-area');
  const button = header?.querySelector('.ag-offcanvas-btn-1');
  if (!button) return;
  const menu = header.querySelector('.ag-header-1-menu');
  const drawer = document.querySelector('.offcanvas_box_active');
  const overlay = document.querySelector('.wa-overly');
  const desktop = matchMedia('(min-width: 1200px)');
  const useDrawer = () => drawer && !desktop.matches;
  menu.id = 'header-menu';
  if (drawer) drawer.id ||= 'header-drawer';

  function setOpen(open) {
    const mobile = useDrawer();
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-controls', mobile ? drawer.id : menu.id);
    button.classList.toggle('active', open);
    menu.classList.toggle('active', open && !mobile);
    menu.inert = !open || !!mobile;
    if (drawer) {
      drawer.classList.toggle('active', open && mobile);
      drawer.inert = !open || !mobile;
      overlay?.classList.toggle('active', open && mobile);
      if (open && mobile) drawer.querySelector('.offcanvas_box_close')?.focus();
    }
  }

  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  setOpen(false);
  button.addEventListener('click', () => setOpen(!isOpen()));
  desktop.addEventListener('change', () => setOpen(false));
  document.addEventListener('click', event => {
    const target = event.target;
    if (!isOpen() || button.contains(target)) return;
    if (target.closest('.offcanvas_box_close')) {
      setOpen(false);
      button.focus();
    } else if (target.closest('a') || (!menu.contains(target) && !drawer?.contains(target))) {
      setOpen(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      button.focus();
    }
  });
})();

