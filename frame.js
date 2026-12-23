// Menu of lessons inside one subject: bring the current lesson into view where the row scrolls sideways (phones).
const centre = () => {
  for (const here of document.querySelectorAll('.subnav [aria-current="page"]')) {
    const row = here.parentNode;
    row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }
};
centre();
document.fonts?.ready.then(centre);
