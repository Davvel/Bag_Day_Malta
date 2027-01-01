export function attachPickLists(container) {
 const rows = [...container.querySelectorAll('[data-pick-list]')];
 let active;
 function setOpen(row, open) {
  row.querySelector('[data-pick-toggle]').setAttribute('aria-expanded', String(open));
  row.querySelector('.pick-list-panel').inert = !open;
  row.toggleAttribute('data-open', open);
  active = open ? row : null;
 }
 function close() {
  if (active) setOpen(active, false);
 }
 for (const row of rows) {
  row.querySelector('[data-pick-toggle]').onclick = () => {
   const open = active !== row;
   close();
   if (open) setOpen(row, true);
  };
  if (row.dataset.pickList === 'single') {
   row.querySelector('.pick-list-panel').onclick = event => {
    if (!event.target.matches('input[type="radio"]')) return;
    close();
    row.querySelector('[data-pick-toggle]').focus();
   };
  }
 }
 container.onclick = event => {
  if (active && !active.contains(event.target)) close();
 };
 container.onkeydown = event => {
  if (event.key !== 'Escape' || !active) return;
  const toggle = active.querySelector('[data-pick-toggle]');
  event.preventDefault();
  close();
  toggle.focus();
 };
 return close;
}
