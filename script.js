// ============================================================================
// Unstoppable Code — Interactive Showcase & Contact Enhancements
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  // 0. Scroll-Reveal Sticky Top Navigation
  const topNav = document.querySelector(".top-nav");
  const heroShell = document.querySelector(".hero-image-shell");
  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");

  if (topNav) {
    const updateNavVisibility = () => {
      const heroThreshold = heroShell
        ? Math.max(180, heroShell.offsetHeight * 0.55)
        : 240;
      const shouldShow = window.scrollY > heroThreshold;
      topNav.classList.toggle("is-visible", shouldShow);

      if (!shouldShow && navLinks && mobileBtn) {
        navLinks.classList.remove("open");
        mobileBtn.setAttribute("aria-expanded", "false");
      }
    };

    window.addEventListener("scroll", updateNavVisibility, { passive: true });
    window.addEventListener("resize", updateNavVisibility, { passive: true });
    updateNavVisibility();
  }

  // 1. Mobile Navigation Toggle
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      mobileBtn.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("open");
        mobileBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 2. Interactive TopNews Mini-Feed Preview (Section 1)
  const tnFeed = document.getElementById("tnFeed");
  const tnTabs = document.querySelectorAll(".tn-tab");

  const tnStories = {
    crypto: [
      { id: "c1", votes: 184, title: "Solana ZK Proof-of-Impression hits sub-second ad finality", meta: "panoramaprotocol.com • 42 comments" },
      { id: "c2", votes: 141, title: "Domain USDC prize pools reward top internet commentary daily", meta: "commentprotocol.com • 67 comments" },
      { id: "c3", votes: 96,  title: "Ethical on-chain data provenance with DefraDB + USDC", meta: "fairtradedata.org • 29 comments" },
    ],
    ai: [
      { id: "a1", votes: 215, title: "AI agents paying micro-bounties for pre-launch video hook tests", meta: "ratemyvideo.xyz • 51 comments" },
      { id: "a2", votes: 162, title: "Autonomous licensing for AI training sets using Fair Trade Data", meta: "fairtradedata.org • 38 comments" },
      { id: "a3", votes: 118, title: "Live AI highlight clipping inside interactive crypto streams", meta: "streamy.rocks • 24 comments" },
    ],
    desci: [
      { id: "d1", votes: 132, title: "Open peer-review bounties funded via universal comment layers", meta: "commentprotocol.com • 33 comments" },
      { id: "d2", votes: 109, title: "Verifiable public datasets with cryptographic consent logs", meta: "fairtradedata.org • 19 comments" },
      { id: "d3", votes: 87,  title: "Community-ranked DeSci breakthroughs without algorithmic feeds", meta: "topnews.network • 15 comments" },
    ],
  };

  const votedIds = new Set();

  function renderTopNews(category) {
    if (!tnFeed) return;
    const items = tnStories[category] || tnStories.crypto;
    tnFeed.innerHTML = items
      .map((item) => {
        const isVoted = votedIds.has(item.id);
        const count = item.votes + (isVoted ? 1 : 0);
        return `
          <div class="tn-item">
            <button type="button" class="tn-upvote ${isVoted ? "voted" : ""}" data-story-id="${item.id}" aria-label="Upvote story">
              <span>▲</span>
              <span>${count}</span>
            </button>
            <div>
              <div class="tn-item-title">${item.title}</div>
              <div class="tn-item-meta">${item.meta}</div>
            </div>
          </div>
        `;
      })
      .join("");

    tnFeed.querySelectorAll(".tn-upvote").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-story-id");
        if (!id) return;
        if (votedIds.has(id)) {
          votedIds.delete(id);
        } else {
          votedIds.add(id);
        }
        renderTopNews(category);
      });
    });
  }

  tnTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tnTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const cat = tab.getAttribute("data-tn-cat") || "crypto";
      renderTopNews(cat);
    });
  });

  renderTopNews("crypto");

  // 3. Pre-select Project in Contact Form when clicking "Explore Streamy"
  const projectSelect = document.getElementById("contactProject");
  document.querySelectorAll(".js-select-project").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const proj = trigger.getAttribute("data-project");
      if (projectSelect && proj) {
        projectSelect.value = proj;
      }
    });
  });

  // 4. Copy Studio Email Button
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = "hello@unstoppablecode.com";
      try {
        await navigator.clipboard.writeText(email);
        copyEmailBtn.textContent = "Copied ✓";
        setTimeout(() => {
          copyEmailBtn.textContent = "Copy";
        }, 1800);
      } catch {
        copyEmailBtn.textContent = email;
      }
    });
  }

  // 5. Contact Form Handling (Uses protected form endpoint with CAPTCHA enabled, falling back to studio mailto)
  const contactForm = document.getElementById("contactForm");
  const formFeedback = document.getElementById("formFeedback");

  if (contactForm && formFeedback) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("contactName").value.trim();
      const email = document.getElementById("contactEmail").value.trim();
      const project = document.getElementById("contactProject").value;
      const message = document.getElementById("contactMessage").value.trim();
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const submitLabel = submitBtn ? submitBtn.querySelector("span:last-child") : null;

      if (!name || !email || !message) {
        formFeedback.textContent = "Please fill in your name, email, and message!";
        formFeedback.className = "form-feedback error";
        return;
      }

      const subjectText = `[Unstoppable Code — ${project}] Message from ${name}`;
      const configuredEndpoint = (contactForm.getAttribute("data-form-endpoint") || "").trim();

      if (!configuredEndpoint) {
        formFeedback.textContent = "Opening your mail client to send to hello@unstoppablecode.com...";
        formFeedback.className = "form-feedback";
        const subject = encodeURIComponent(subjectText);
        const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nProject: ${project}\n\n${message}`);
        window.location.href = `mailto:hello@unstoppablecode.com?subject=${subject}&body=${body}`;
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = "Sending...";
      formFeedback.textContent = "Sending your message...";
      formFeedback.className = "form-feedback";

      try {
        const res = await fetch(configuredEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name,
            email,
            project,
            message,
            _subject: subjectText,
            _replyto: email,
            _template: "table",
            _captcha: "true",
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.success === "false" || data.success === false) {
          throw new Error(data.message || "Form submission failed");
        }

        formFeedback.textContent = `Thanks, ${name}! Your message for ${project} has been sent.`;
        formFeedback.className = "form-feedback";
        contactForm.reset();
      } catch {
        formFeedback.textContent = "Opening your mail client to send to hello@unstoppablecode.com...";
        formFeedback.className = "form-feedback";
        const subject = encodeURIComponent(subjectText);
        const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nProject: ${project}\n\n${message}`);
        window.location.href = `mailto:hello@unstoppablecode.com?subject=${subject}&body=${body}`;
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = "Send Message";
      }
    });
  }

  // 6. Named CTA Button Click Tracking (GA4 + Microsoft Clarity)
  const trackCtaEvent = (eventName, label, href) => {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, {
        event_category: "cta_click",
        event_label: label,
        link_url: href,
        transport_type: "beacon",
      });
    }
    if (typeof window.clarity === "function") {
      window.clarity("event", eventName);
    }
  };

  document.querySelectorAll("a[data-track-event]").forEach((link) => {
    link.addEventListener("click", () => {
      const eventName = link.getAttribute("data-track-event");
      if (!eventName) return;
      const label = (link.getAttribute("aria-label") || link.textContent || "").trim();
      const href = link.getAttribute("href") || "";
      trackCtaEvent(eventName, label, href);
    });
  });
});
