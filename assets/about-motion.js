(() => {
    const photo = document.querySelector('#about .about-img');
    if (!photo) return;

    if (!('IntersectionObserver' in window)) {
        photo.classList.add('is-visible');
        return;
    }

    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            photo.classList.toggle('is-visible', entry.isIntersecting);
        }
    });
    observer.observe(photo);
})();
