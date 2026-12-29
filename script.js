// ============================================================================
// Unstoppable Code — Interactive Showcase & Contact Enhancements
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Helper: GA4 + Microsoft Clarity CTA & interaction tracking
  const trackCtaEvent = (eventName, label, href) => {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, {
        event_category: "cta_click",
        event_label: label,
        link_url: href || "",
        transport_type: "beacon",
      });
    }
    if (typeof window.clarity === "function") {
      window.clarity("event", eventName);
    }
  };

  // 0. Scroll-Reveal Sticky Top Navigation (with inert + Escape/outside-click)
  const topNav = document.querySelector(".top-nav");
  const heroShell = document.querySelector(".hero-image-shell");
  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");

  const closeMobileMenu = () => {
    if (navLinks && mobileBtn) {
      navLinks.classList.remove("open");
      mobileBtn.setAttribute("aria-expanded", "false");
    }
  };

  if (topNav) {
    const updateNavVisibility = () => {
      const heroThreshold = heroShell
        ? Math.max(180, heroShell.offsetHeight * 0.55)
        : 240;
      const shouldShow = window.scrollY > heroThreshold;
      topNav.classList.toggle("is-visible", shouldShow);
      topNav.inert = !shouldShow;

      if (!shouldShow) {
        closeMobileMenu();
      }
    };

    window.addEventListener("scroll", updateNavVisibility, { passive: true });
    window.addEventListener("resize", updateNavVisibility, { passive: true });
    updateNavVisibility();
  }

  // 1. Mobile Navigation Toggle (click, Escape key, click outside)
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle("open");
      mobileBtn.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        closeMobileMenu();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navLinks.classList.contains("open")) {
        closeMobileMenu();
        mobileBtn.focus();
      }
    });

    document.addEventListener("click", (e) => {
      if (
        navLinks.classList.contains("open") &&
        topNav &&
        !topNav.contains(e.target)
      ) {
        closeMobileMenu();
      }
    });
  }

  // 2. Interactive TopNews Mini-Feed Preview (Section 1 — accessible ARIA + focus retention)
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

  function renderTopNews(category, focusStoryId) {
    if (!tnFeed) return;
    const items = tnStories[category] || tnStories.crypto;
    tnFeed.innerHTML = items
      .map((item) => {
        const isVoted = votedIds.has(item.id);
        const count = item.votes + (isVoted ? 1 : 0);
        return `
          <div class="tn-item">
            <button type="button" class="tn-upvote ${isVoted ? "voted" : ""}" data-story-id="${item.id}" aria-pressed="${isVoted}" aria-label="${isVoted ? "Remove upvote from" : "Upvote"} ${item.title}">
              <span aria-hidden="true">▲</span>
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
        renderTopNews(category, id);
      });
    });

    if (focusStoryId) {
      const refocusBtn = tnFeed.querySelector(`.tn-upvote[data-story-id="${focusStoryId}"]`);
      if (refocusBtn) refocusBtn.focus();
    }
  }

  tnTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tnTabs.forEach((t) => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      const cat = tab.getAttribute("data-tn-cat") || "crypto";
      renderTopNews(cat);
    });
  });

  renderTopNews("crypto");

  // 3. Copy Studio Email Button (with fallback copy + clean reset)
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = "unstoppablecodeventurestudio@gmail.com";
      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(email);
          copied = true;
        }
      } catch {
        copied = false;
      }

      if (!copied) {
        try {
          const temp = document.createElement("textarea");
          temp.value = email;
          temp.setAttribute("readonly", "");
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          copied = document.execCommand("copy");
          document.body.removeChild(temp);
        } catch {
          copied = false;
        }
      }

      copyEmailBtn.textContent = copied ? "Copied ✓" : "Copy Email";
      setTimeout(() => {
        copyEmailBtn.textContent = "Copy";
      }, 2000);
    });
  }

  // 4. Contact Form Handling (submits directly to hardened /api/contact endpoint)
  const contactForm = document.getElementById("contactForm");
  const formFeedback = document.getElementById("formFeedback");

  if (contactForm && formFeedback) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("contactName");
      const emailInput = document.getElementById("contactEmail");
      const projectSelect = document.getElementById("contactProject");
      const messageInput = document.getElementById("contactMessage");
      const honeyInput = contactForm.querySelector('input[name="_honey"]');

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      const project = projectSelect.value;
      const message = messageInput.value.trim();
      const honey = honeyInput ? honeyInput.value.trim() : "";

      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const submitLabel = submitBtn ? submitBtn.querySelector("span:last-child") : null;

      [nameInput, emailInput, messageInput].forEach((el) => el.removeAttribute("aria-invalid"));

      // Silently accept honeypot-filled bot submissions
      if (honey) {
        formFeedback.textContent = "Thanks! Your message has been received.";
        formFeedback.className = "form-feedback";
        contactForm.reset();
        return;
      }

      if (!name) {
        nameInput.setAttribute("aria-invalid", "true");
        nameInput.focus();
        formFeedback.textContent = "Please enter your name.";
        formFeedback.className = "form-feedback error";
        return;
      }

      if (!EMAIL_RE.test(email)) {
        emailInput.setAttribute("aria-invalid", "true");
        emailInput.focus();
        formFeedback.textContent = "Please enter a valid email address.";
        formFeedback.className = "form-feedback error";
        return;
      }

      if (message.length < 5) {
        messageInput.setAttribute("aria-invalid", "true");
        messageInput.focus();
        formFeedback.textContent = "Please enter a short message (at least 5 characters).";
        formFeedback.className = "form-feedback error";
        return;
      }

      const configuredEndpoint = (contactForm.getAttribute("data-form-endpoint") || "").trim();
      if (!configuredEndpoint) {
        formFeedback.textContent = "Contact service unavailable — please email unstoppablecodeventurestudio@gmail.com directly.";
        formFeedback.className = "form-feedback error";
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
          signal: AbortSignal.timeout(8_000),
          body: JSON.stringify({
            name,
            email,
            project,
            message,
            _honey: honey,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Request failed (HTTP ${res.status})`);
        }

        if (data.useBrowserRelay && EMAIL_RE.test(email)) {
          try {
            await fetch("https://formsubmit.co/ajax/d3570ff12ff620571ce103051404893a", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              signal: AbortSignal.timeout(8_000),
              body: JSON.stringify({
                name,
                email,
                project,
                message,
                _subject: `[Unstoppable Code] ${project} — from ${name} (${email})`,
                _replyto: email,
                _template: "table",
                _captcha: "false",
              }),
            });
          } catch {
            // Backend already logged verified inquiry
          }
        }

        trackCtaEvent("contact_form_submit", project, configuredEndpoint);
        if (typeof window.ucRetarget === "function") {
          window.ucRetarget("generate_lead", { source: "contact_form", event_label: project });
        }
        formFeedback.textContent = `Thanks, ${name}! Your message for ${project} has been sent.`;
        formFeedback.className = "form-feedback";
        contactForm.reset();
      } catch (err) {
        formFeedback.textContent =
          err instanceof Error && err.message && !err.message.startsWith("Request failed")
            ? err.message
            : "Couldn't send right now — please email unstoppablecodeventurestudio@gmail.com directly.";
        formFeedback.className = "form-feedback error";
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = "Send Message";
      }
    });
  }

  // 5. Email Drop List Signup (FTDP `default-contacts` Opt-In + /api/subscribe Backup + Retargeting)
  const dropListForm = document.getElementById("dropListForm");
  const dropListFeedback = document.getElementById("dropListFeedback");
  const dropListConsent = document.getElementById("dropListConsent");
  const dropListLegalNotice = document.getElementById("dropListLegalNotice");
  const dropListJurisdictionBadge = document.getElementById("dropListJurisdictionBadge");
  const dropListRevokeBtn = document.getElementById("dropListRevokeBtn");
  let activeDropLegalText = "";

  if (dropListLegalNotice && typeof window.ucGetFtdpLegalWording === "function") {
    window.ucGetFtdpLegalWording()
      .then((wording) => {
        if (!wording) return;
        if (wording.optInText) {
          activeDropLegalText = wording.optInText;
          dropListLegalNotice.textContent = wording.optInText;
        }
        if (dropListJurisdictionBadge && wording.jurisdiction) {
          dropListJurisdictionBadge.textContent = `FTDP Zero-PII · ${wording.jurisdiction} ${wording.version || "2026-04-v1"}`;
        }
      })
      .catch(() => {});
  }

  if (dropListRevokeBtn && dropListFeedback) {
    dropListRevokeBtn.addEventListener("click", async () => {
      const emailInput = document.getElementById("dropListEmail");
      const email = emailInput ? emailInput.value.trim() : "";
      if (!EMAIL_RE.test(email)) {
        if (emailInput) {
          emailInput.setAttribute("aria-invalid", "true");
          emailInput.focus();
        }
        dropListFeedback.textContent = "Enter your email above first, then click Opt out.";
        dropListFeedback.className = "form-feedback error";
        return;
      }
      dropListRevokeBtn.disabled = true;
      dropListFeedback.textContent = "Recording zero-PII opt-out receipt...";
      dropListFeedback.className = "form-feedback";
      try {
        if (typeof window.ucRevokeDropOptIn !== "function") {
          throw new Error("Opt-out helper is still loading — please try again.");
        }
        await window.ucRevokeDropOptIn(email);
        dropListFeedback.textContent = "✓ Opt-out recorded in FTDP (hashed suppression active — zero raw email sent).";
        dropListFeedback.className = "form-feedback";
        if (emailInput) emailInput.value = "";
      } catch (err) {
        dropListFeedback.textContent =
          err instanceof Error && err.message
            ? err.message
            : "Could not process opt-out right now — email unstoppablecodeventurestudio@gmail.com.";
        dropListFeedback.className = "form-feedback error";
      } finally {
        dropListRevokeBtn.disabled = false;
      }
    });
  }

  if (dropListForm && dropListFeedback) {
    dropListForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById("dropListEmail");
      const honeyInput = dropListForm.querySelector('input[name="_honey"]');
      const submitBtn = dropListForm.querySelector('button[type="submit"]');
      const submitLabel = submitBtn ? submitBtn.querySelector("span:last-child") : null;

      const email = emailInput ? emailInput.value.trim() : "";
      const honey = honeyInput ? honeyInput.value.trim() : "";

      if (emailInput) emailInput.removeAttribute("aria-invalid");

      if (honey) {
        dropListFeedback.textContent = "✓ You're on the list!";
        dropListFeedback.className = "form-feedback";
        dropListForm.reset();
        return;
      }

      if (!EMAIL_RE.test(email)) {
        if (emailInput) {
          emailInput.setAttribute("aria-invalid", "true");
          emailInput.focus();
        }
        dropListFeedback.textContent = "Please enter a valid email address.";
        dropListFeedback.className = "form-feedback error";
        return;
      }

      if (dropListConsent && !dropListConsent.checked) {
        dropListConsent.focus();
        dropListFeedback.textContent = "Please check the opt-in consent box above to join the drop list.";
        dropListFeedback.className = "form-feedback error";
        return;
      }

      const endpoint = (dropListForm.getAttribute("data-subscribe-endpoint") || "").trim();
      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = "Joining...";
      dropListFeedback.textContent = "Recording FTDP consent & adding you to the drop list...";
      dropListFeedback.className = "form-feedback";

      try {
        const ftdpPromise =
          typeof window.ucRecordDropOptIn === "function"
            ? window.ucRecordDropOptIn({
                email,
                source: "homepage_drop_list",
                consentTextSnapshot: activeDropLegalText || undefined,
              })
            : Promise.resolve({ ok: false, skipped: true });

        const relayPromise = endpoint
          ? fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              signal: AbortSignal.timeout(8_000),
              body: JSON.stringify({
                email,
                source: "homepage_drop_list",
                page: window.location.pathname,
                _honey: honey,
              }),
            })
              .then(async (res) => {
                const data = await res.json().catch(() => ({}));
                return { ok: Boolean(res.ok && data.ok), data };
              })
              .catch(() => ({ ok: false, data: {} }))
          : Promise.resolve({ ok: false, data: {} });

        const [ftdpResult, relayResult] = await Promise.all([ftdpPromise, relayPromise]);

        if (!ftdpResult.ok && !relayResult.ok) {
          throw new Error(relayResult.data?.error || ftdpResult.error || "Could not save your signup right now.");
        }

        if (relayResult.data?.useBrowserRelay && EMAIL_RE.test(email)) {
          fetch("https://formsubmit.co/ajax/d3570ff12ff620571ce103051404893a", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              list: "AI Hollywood Drop & Updates List",
              email,
              subscriber_email: email,
              source: "homepage_drop_list",
              page: window.location.pathname,
              _subject: `[Unstoppable Code Drop List] New Subscriber: ${email}`,
              _replyto: email,
              _template: "table",
              _captcha: "false",
            }),
          }).catch(() => {});
        }

        trackCtaEvent("generate_lead", "homepage_drop_list", endpoint);
        if (typeof window.ucRetarget === "function") {
          window.ucRetarget("generate_lead", { source: "homepage_drop_list" });
        }
        const proofSuffix =
          ftdpResult.ok && ftdpResult.consentProofHash
            ? ` (FTDP receipt ${ftdpResult.consentProofHash.slice(0, 10)}…)`
            : "";
        dropListFeedback.textContent = `✓ ${relayResult.data?.message || "You're on the list!"}${proofSuffix}`;
        dropListFeedback.className = "form-feedback";
        dropListForm.reset();
      } catch (err) {
        dropListFeedback.textContent =
          err instanceof Error && err.message
            ? err.message
            : "Could not join right now — please try again in a moment.";
        dropListFeedback.className = "form-feedback error";
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = "Join Drop List";
      }
    });
  }

  // 6. Named CTA & Button Click Tracking (GA4 + Microsoft Clarity)
  document.querySelectorAll("[data-track-event]").forEach((el) => {
    el.addEventListener("click", () => {
      const eventName = el.getAttribute("data-track-event");
      if (!eventName) return;
      const label = (el.getAttribute("aria-label") || el.textContent || "").trim();
      const href = el.getAttribute("href") || "";
      trackCtaEvent(eventName, label, href);
    });
  });
});
