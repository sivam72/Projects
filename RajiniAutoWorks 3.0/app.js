const menu = document.querySelector(".menu");
const mobile = document.querySelector(".mobile");

if(menu && mobile){
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", String(!open));
    mobile.hidden = open;
  });

  mobile.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", "false");
      mobile.hidden = true;
    });
  });
}

// year
document.querySelectorAll("#year").forEach(el => {
  el.textContent = new Date().getFullYear();
});

// status (8:30 AM - 9:00 PM)
const now = new Date();
const minutes = now.getHours() * 60 + now.getMinutes();
const open = (8 * 60 + 30);
const close = (21 * 60);

const isOpen = minutes >= open && minutes < close;

const statusText = document.getElementById("statusText");
const statusBadge = document.getElementById("statusBadge");

if(statusText && statusBadge){
  if(isOpen){
    statusBadge.classList.add('is-open');
    statusBadge.classList.remove('is-closed');
    statusText.classList.add('is-open');
    statusText.classList.remove('is-closed');
    statusText.textContent = "Open Now";
    statusBadge.textContent = "OPEN";
  }else{
    statusBadge.classList.add('is-closed');
    statusBadge.classList.remove('is-open');
    statusText.classList.add('is-closed');
    statusText.classList.remove('is-open');
    statusText.textContent = "Closed Now";
    statusBadge.textContent = "CLOSED";
  }
}
