document.documentElement.classList.add("js");

const menuToggle = document.querySelector(".menu-toggle");
const siteMenu = document.querySelector("#site-menu");
const menuContent = siteMenu.querySelector(".site-menu-content");
const headerMain = menuToggle.closest(".header-main");
const headerInquiry = headerMain.querySelector('.header-actions a[href="#contact"]');
const headerStore = headerMain.querySelector(".header-store");

const headerLayout = new ResizeObserver(() => {
    const inquiry = headerInquiry.getBoundingClientRect();
    if (!inquiry.width) {
        menuToggle.style.marginInlineStart = "";
        return;
    }

    const inquiryCenter = inquiry.left + inquiry.width / 2;
    const offset = headerMain.getBoundingClientRect().right - inquiryCenter - menuToggle.offsetWidth / 2;
    menuToggle.style.marginInlineStart = `${offset}px`;
});

headerLayout.observe(headerMain);
headerLayout.observe(headerInquiry);
headerLayout.observe(headerStore);

menuToggle.addEventListener("click", () => {
    menuToggle.focus({ preventScroll: true });
    siteMenu.showModal();
    menuContent.scrollTop = 0;
    menuToggle.setAttribute("aria-expanded", "true");
});

siteMenu.querySelector(".menu-close").addEventListener("click", () => siteMenu.close());

siteMenu.addEventListener("close", () => {
    menuToggle.setAttribute("aria-expanded", String(siteMenu.open));
});

menuContent.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target.closest("a")) siteMenu.close();
});

function initHeroCarousel(carousel) {
    const hero = carousel.querySelector(".hero");
    const slides = [...hero.querySelectorAll(".hero-image")];
    const controls = carousel.querySelector(".hero-controls");
    const rotation = controls.querySelector(".hero-rotation");
    const dots = [...controls.querySelectorAll(".hero-dots button")];
    const status = controls.querySelector(".hero-status");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const interval = 3000;
    let active = 0;
    let requested = 0;
    let requestId = 0;
    let timer;
    let playing = false;
    let hovered = false;

    function slideIndex(index) {
        return (index + slides.length) % slides.length;
    }

    function loadImage(image) {
        if (!image.hasAttribute("src")) image.src = image.dataset.src;
        return image.decode().then(() => true, () => false);
    }

    async function showSlide(index, announce = false) {
        requested = slideIndex(index);
        const next = requested;
        const id = ++requestId;
        const image = slides[next];
        if (!(await loadImage(image)) || id !== requestId) return;
        if (!announce && (!playing || hovered || document.hidden)) {
            requested = active;
            return;
        }

        slides[active].hidden = true;
        dots[active].removeAttribute("aria-current");
        image.hidden = false;
        hero.dataset.tone = image.dataset.tone;
        dots[next].setAttribute("aria-current", "true");
        active = next;
        if (announce) status.textContent = `슬라이드 ${active + 1} / ${slides.length}`;
        void loadImage(slides[slideIndex(active + 1)]);
    }

    function scheduleRotation() {
        window.clearTimeout(timer);
        if (!playing || hovered || document.hidden) return;
        timer = window.setTimeout(async () => {
            await showSlide(requested + 1);
            scheduleRotation();
        }, interval);
    }

    function setPlaying(value) {
        playing = value;
        rotation.toggleAttribute("data-playing", playing);
        rotation.setAttribute("aria-label", playing ? "자동 재생 정지" : "자동 재생 시작");
        scheduleRotation();
    }

    function selectSlide(index) {
        setPlaying(false);
        void showSlide(index, true);
    }

    controls.querySelector(".hero-prev").addEventListener("click", () => selectSlide(requested - 1));
    controls.querySelector(".hero-next").addEventListener("click", () => selectSlide(requested + 1));
    dots.forEach((dot, index) => dot.addEventListener("click", () => selectSlide(index)));
    rotation.addEventListener("click", () => {
        hovered = false;
        setPlaying(!playing);
    });

    carousel.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse") return;
        hovered = true;
        scheduleRotation();
    });
    carousel.addEventListener("pointerleave", () => {
        hovered = false;
        scheduleRotation();
    });
    carousel.addEventListener("focusin", (event) => {
        if (event.target !== rotation) setPlaying(false);
    });
    document.addEventListener("visibilitychange", scheduleRotation);
    reducedMotion.addEventListener("change", (event) => {
        if (event.matches) setPlaying(false);
    });
    void loadImage(slides[0]).then(() => loadImage(slides[1]));
    controls.hidden = false;
    setPlaying(!reducedMotion.matches);
}

initHeroCarousel(document.querySelector(".hero-carousel"));

function initScrollReveal() {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) reveal(entry.target);
        }
    }, { rootMargin: "0px 0px -36px 0px" });

    function reveal(element) {
        element.removeAttribute("data-reveal-pending");
        observer.unobserve(element);
    }

    for (const element of document.querySelectorAll("[data-reveal]")) {
        const { top, bottom } = element.getBoundingClientRect();
        if (top < window.innerHeight && bottom > 0) continue;
        element.setAttribute("data-reveal-pending", "");
        element.addEventListener("focusin", () => reveal(element), { once: true });
        observer.observe(element);
    }
}

initScrollReveal();

function initCollectionBannerVideo(video) {
    if (!video || !("IntersectionObserver" in window)) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    const banner = video.closest(".collection-banner");
    const drawing = video.parentElement;
    const visibleThreshold = .65;
    let bannerVisible = false;
    let drawingVisible = false;
    let playback = null;

    function resetPlayback() {
        playback = null;
        video.setAttribute("data-play-pending", "");
        video.pause();
        if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0;
    }

    const observer = new IntersectionObserver((entries) => {
        if (reducedMotion.matches) return;

        for (const entry of entries) {
            if (entry.target === banner) {
                bannerVisible = entry.isIntersecting;
                if (!bannerVisible && playback) resetPlayback();
            } else {
                drawingVisible = entry.intersectionRatio >= visibleThreshold;
            }
        }

        if (!bannerVisible || !drawingVisible || playback) return;

        video.playbackRate = 3;
        const attempt = video.play();
        playback = attempt;
        attempt
            .catch(() => {
                if (playback === attempt) video.load();
            })
            .finally(() => {
                if (playback === attempt) video.removeAttribute("data-play-pending");
            });
    }, { threshold: [0, visibleThreshold] });

    video.setAttribute("data-play-pending", "");
    observer.observe(banner);
    observer.observe(drawing);

    reducedMotion.addEventListener("change", (event) => {
        if (!event.matches) return;

        observer.disconnect();
        playback = null;
        video.load();
        video.removeAttribute("data-play-pending");
    });
}

initCollectionBannerVideo(document.querySelector(".collection-banner-video"));

function initCollectionCarousel(section) {
    const viewport = section?.querySelector(".collection-viewport");
    if (!viewport) return;

    const navigation = section.querySelector(".collection-navigation");
    const controls = navigation.querySelector(".collection-controls");
    const progress = controls.querySelector(".collection-progress");
    const counter = controls.querySelector(".collection-counter");
    const previous = navigation.querySelector(".collection-prev");
    const next = navigation.querySelector(".collection-next");
    const status = controls.querySelector(".collection-status");
    const slides = [...viewport.querySelectorAll(".collection-slide")];
    const titles = slides.map(slide => slide.querySelector(".collection-title"));
    const titleRow = document.createElement("div");
    titleRow.className = "collection-titles";
    titleRow.append(...titles);
    navigation.before(titleRow);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const loop = slides.length > 1;
    const firstPosition = Number(loop);
    let active = -1;
    let moving = false;
    let width = viewport.getBoundingClientRect().width;
    let scrollEndTimer;

    if (loop) {
        const cloneSlide = (slide) => {
            const clone = slide.cloneNode(true);
            clone.inert = true;
            clone.setAttribute("aria-hidden", "true");
            clone.removeAttribute("aria-labelledby");
            return clone;
        };
        viewport.prepend(cloneSlide(slides.at(-1)));
        viewport.append(cloneSlide(slides[0]));
    }

    function scrollToPosition(position, behavior = "instant") {
        viewport.scrollTo({ left: position * width, behavior });
    }

    function currentPosition() {
        return Math.round(viewport.scrollLeft / width);
    }

    function syncControls() {
        const position = currentPosition();
        const index = (position - firstPosition + slides.length) % slides.length;
        const slide = slides[index];
        if (!slide) return;
        if (index === active) return;

        active = index;
        previous.disabled = next.disabled = slides.length <= 1;
        previous.removeAttribute("aria-disabled");
        slides.forEach((item, itemIndex) => {
            item.classList.toggle("is-current", itemIndex === index);
            titles[itemIndex].classList.toggle("is-current", itemIndex === index);
        });
        const title = titles[index];
        progress.value = index + 1;
        progress.setAttribute("aria-valuetext", `전체 ${slides.length}개 중 ${index + 1}번째`);
        counter.textContent = `${String(index + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
        status.textContent = title.textContent.trim();
    }

    function finishScroll() {
        syncControls();
        // The edge copy and its matching slide look identical.
        if (loop && (currentPosition() === 0 || currentPosition() === slides.length + 1)) {
            scrollToPosition(active + firstPosition);
        }
        moving = false;
    }

    function goToSlide(index) {
        if (moving || !slides[index] || index === active) return;
        moveToPosition(index + firstPosition);
    }

    function moveToPosition(position) {
        if (reducedMotion.matches) {
            scrollToPosition(position);
            finishScroll();
            return;
        }
        moving = true;
        scrollToPosition(position, "smooth");
    }

    function step(direction) {
        if (!loop || moving) return;
        moveToPosition(active + firstPosition + direction);
    }

    previous.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    progress.addEventListener("click", (event) => {
        const bounds = progress.getBoundingClientRect();
        const ratio = (event.clientX - bounds.left) / bounds.width;
        goToSlide(Math.min(slides.length - 1, Math.floor(ratio * slides.length)));
    });
    viewport.addEventListener("scroll", () => {
        syncControls();
        if (!("onscrollend" in viewport)) {
            clearTimeout(scrollEndTimer);
            scrollEndTimer = setTimeout(finishScroll, 150);
        }
    }, { passive: true });
    viewport.addEventListener("scrollend", finishScroll);
    viewport.addEventListener("keydown", (event) => {
        if (event.target !== viewport) return;
        const targets = {
            ArrowLeft: () => step(-1),
            ArrowRight: () => step(1),
            Home: () => goToSlide(0),
            End: () => goToSlide(slides.length - 1)
        };
        if (!Object.hasOwn(targets, event.key)) return;

        event.preventDefault();
        targets[event.key]();
    });

    progress.max = slides.length;
    viewport.setAttribute("data-collection-ready", "");
    scrollToPosition(firstPosition);
    syncControls();
    navigation.hidden = false;

    const slideLayout = new ResizeObserver(() => {
        const nextWidth = viewport.getBoundingClientRect().width;
        if (!nextWidth || nextWidth === width) return;
        width = nextWidth;
        scrollToPosition(active + firstPosition);
        finishScroll();
    });
    slideLayout.observe(viewport);

    if ("IntersectionObserver" in window) {
        const textReplay = new IntersectionObserver(entries => {
            section.toggleAttribute("data-collection-in-view", entries.at(-1).isIntersecting);
        });
        textReplay.observe(titleRow);

        // Replay both gallery copies together so wrapping does not restart the animation.
        const amenitiesGalleries = viewport.querySelectorAll(".collection-amenities-gallery");
        const photoReveal = new IntersectionObserver(entries => {
            const inView = entries.at(-1).intersectionRatio >= .12;
            amenitiesGalleries.forEach(gallery => gallery.toggleAttribute("data-photo-in-view", inView));
        }, { threshold: .12 });
        photoReveal.observe(viewport);
    }
}

initCollectionCarousel(document.querySelector("#collections"));

function initProductSearch() {
    const form = document.querySelector("#product-search");
    if (!form) return;

    const input = document.querySelector("#search-input");
    const categories = [...document.querySelectorAll("[data-category]")];
    const results = document.querySelector("#search-results");
    const resultsTitle = document.querySelector("#results-title");
    const resultsMessage = document.querySelector("#results-message");
    const resultsList = document.querySelector("#result-list");

    function normalize(text) {
        return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}+]/gu, "");
    }

    const products = [...document.querySelectorAll("[data-product]")].map((link) => ({
        name: (link.querySelector(".product-name") ?? link).textContent.trim(),
        href: link.getAttribute("href"),
        categories: link.dataset.product.split(" "),
        terms: link.dataset.terms
    }));

    const otherAmenities = [
        ["FRECO Deodorant", "19", "프레코 데오도란트 탈취"],
        ["FRECO Hair & Body", "18", "프레코 헤어앤바디 샴푸 바디워시 바디로션"],
        ["Be Different", "17", "비디퍼런트"],
        ["Hydro Basics", "16", "하이드로베이직"],
        ["Primage Organic Kids", "13", "프리메라쥬 프리마쥬 유아 어린이 키즈"],
        ["NATURA", "12", "나투라"],
        ["ARDER Premium", "9", "아르더 프리미엄"],
        ["Nature Story", "8", "네이처스토리 내추럴스토리"],
        ["ARDER", "2", "아르더"]
    ];

    for (const [name, route, terms] of otherAmenities) {
        products.push({
            name,
            href: `../이전/sm/amenities/${route}/index.html`,
            categories: ["amenity"],
            terms
        });
    }

    for (const product of products) {
        product.searchText = normalize(`${product.name} ${product.terms}`);
        product.searchName = normalize(product.name);
    }

    function setActiveCategory(active) {
        for (const link of categories) {
            if (link === active) {
                link.setAttribute("aria-current", "true");
            } else {
                link.removeAttribute("aria-current");
            }
        }
    }

    function showResults(label, matches) {
        resultsMessage.textContent = matches.length
            ? `“${label}” 관련 제품·제품군 ${matches.length}개`
            : `“${label}”와 일치하는 제품이 없습니다. 다른 제품명이나 키워드로 검색해 보세요.`;

        const rows = matches.map(({ name, href }) => {
            const row = document.createElement("li");
            const link = document.createElement("a");
            const arrow = document.createElement("span");
            link.href = href;
            link.textContent = name;
            arrow.className = "arrow-right";
            arrow.setAttribute("aria-hidden", "true");
            link.append(arrow);
            row.append(link);
            return row;
        });

        resultsList.replaceChildren(...rows);
        results.hidden = false;
        resultsTitle.focus({ preventScroll: true });
        results.scrollIntoView({ block: "start" });
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const query = input.value.trim();
        const terms = query.split(/\s+/u).map(normalize).filter(Boolean);
        if (!terms.length) {
            input.setCustomValidity("제품명 또는 키워드를 입력해 주세요.");
            input.reportValidity();
            return;
        }

        const matches = products.filter((product) => terms.every((term) => product.searchText.includes(term)));
        const exact = normalize(query);
        matches.sort((first, second) => Number(second.searchName.includes(exact)) - Number(first.searchName.includes(exact)));
        setActiveCategory(null);
        showResults(query, matches);
    });

    input.addEventListener("input", () => input.setCustomValidity(""));

    for (const link of categories) {
        link.addEventListener("click", (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            input.value = "";
            input.setCustomValidity("");
            setActiveCategory(link);
            const matches = products.filter((product) => product.categories.includes(link.dataset.category));
            showResults(link.textContent.trim(), matches);
        });
    }

    document.querySelector(".clear-search").addEventListener("click", () => {
        form.reset();
        input.setCustomValidity("");
        setActiveCategory(null);
        results.hidden = true;
        resultsList.replaceChildren();
        input.focus();
    });
}

initProductSearch();
