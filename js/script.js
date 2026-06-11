// Peak Ridge Roofing — shared interactivity

document.addEventListener("DOMContentLoaded", () => {
  /* Mobile navigation toggle */
  const navbar = document.querySelector(".navbar");
  const toggle = document.querySelector(".navbar__toggle");

  if (toggle && navbar) {
    toggle.addEventListener("click", () => {
      navbar.classList.toggle("is-open");
      toggle.classList.toggle("is-active");
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
    });
  }

  /* Mobile dropdown toggle (Services) */
  document.querySelectorAll(".has-dropdown > a").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (window.innerWidth <= 900) {
        e.preventDefault();
        link.parentElement.classList.toggle("open");
      }
    });
  });

  /* Close mobile menu after clicking a link */
  document.querySelectorAll(".navbar__links a:not(.has-dropdown > a)").forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 900 && navbar) {
        navbar.classList.remove("is-open");
        toggle?.classList.remove("is-active");
      }
    });
  });

  /* Scroll-reveal animations */
  const animated = document.querySelectorAll("[data-animate]");
  if ("IntersectionObserver" in window && animated.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    animated.forEach((el) => observer.observe(el));
  } else {
    animated.forEach((el) => el.classList.add("in-view"));
  }
});
