window.__ModuleLoader__.load({
  id: 'dsh-silk-scroll',
  factory() {
    function mount(flow, port) {
      const list = flow.parentElement;
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      const signal = new AbortController();
      let height = flow.offsetHeight;
      let top = port.scrollTop;
      let viewport = port.clientHeight;
      let floorBefore = Math.max(0, port.scrollHeight - viewport);
      let followFrame = 0;
      let live = false;
      let settleUntil = 0;
      let readerPaused = false;
      let seekingEnd = false;
      let following = port.scrollHeight - viewport - top <= 25;
      let offset = 0;
      const bufferSeconds = 0.12;
      let velocity = 0;
      let growthRate = 0;
      let lastGrowth = 0;
      let frame = 0;
      let previous = 0;
      let clipBefore = '';
      let translateBefore = '';
      let suspended = false;

      function reset() {
        if (frame) {
          cancelAnimationFrame(frame);
          flow.style.translate = translateBefore;
          list.style.overflowY = clipBefore;
        }
        frame = offset = velocity = previous = 0;
        lastGrowth = growthRate = 0;
      }
      function draw(time) {
        // Pixels per second, independent of the display refresh rate.
        const dt = Math.max(0, Math.min((time - previous) / 1000, 0.05));
        previous = time;
        growthRate *= Math.exp(-dt / 0.3);
        if (live && time - lastGrowth < 260) {
          // Estimate recent output speed and retain a small reserve between lines.
          const surplus = offset - growthRate * bufferSeconds - Math.min(45, growthRate * 0.1);
          const target = Math.max(0, growthRate + surplus * 2.8);
          velocity += (target - velocity) * (1 - Math.exp(-dt / 0.095));
          velocity = Math.min(velocity, offset * 9);
          offset -= velocity * dt;
        } else {
          // Exact critically damped spring for pauses and the last few lines.
          const frequency = 11;
          const decay = Math.exp(-frequency * dt);
          const drift = frequency * offset - velocity;
          velocity = (velocity + frequency * drift * dt) * decay;
          offset = Math.max(0, (offset + drift * dt) * decay);
        }
        if (offset < 0.4 || motion.matches) return reset();
        flow.style.translate = '0 ' + offset + 'px';
        frame = requestAnimationFrame(draw);
      }
      function sample() {
        const nextHeight = flow.offsetHeight;
        let nextTop = port.scrollTop;
        const growth = nextHeight - height;
        const floor = Math.max(0, port.scrollHeight - port.clientHeight);
        const grew = growth > 0 || floor > floorBefore;
        if (readerPaused && seekingEnd && nextTop > top && floor - nextTop <= 25) {
          readerPaused = false;
          following = true;
          seekingEnd = false;
          wake();
        }
        const tracking = live || performance.now() < settleUntil;
        if (!readerPaused && !suspended && (tracking || following)) {
          if (floor - nextTop > 1 && (tracking || grew || viewport !== port.clientHeight)) {
            port.scrollTop = floor;
            nextTop = port.scrollTop;
          }
          const delta = nextTop - top;
          if (delta > 0 && (tracking || grew) && !motion.matches) {
            if (!frame) {
              clipBefore = list.style.overflowY;
              translateBefore = flow.style.translate;
              list.style.overflowY = 'clip';
              previous = performance.now();
              frame = requestAnimationFrame(draw);
            }
            const now = performance.now();
            growthRate += delta / 0.3;
            lastGrowth = now;
            offset += delta;
            flow.style.translate = '0 ' + offset + 'px';
          }
          if (delta < -0.5) reset();
        }
        top = nextTop;
        height = nextHeight;
        viewport = port.clientHeight;
        floorBefore = floor;
        if (!readerPaused && floor - nextTop <= 1) following = true;
      }
      function takeOver() {
        // Transfer the currently painted position to the native scrollport.
        const visibleTop = port.scrollTop - offset;
        const moving = !!frame;
        reset();
        if (moving) port.scrollTop = visibleTop;
        top = port.scrollTop;
        following = false;
        readerPaused = true;
        seekingEnd = false;
      }
      function onKey(event) {
        if (event.target.closest('input,textarea,[contenteditable=true]')) return;
        if (['ArrowUp', 'PageUp', 'Home'].includes(event.key) || (event.key === ' ' && event.shiftKey)) takeOver();
        else if (['ArrowDown', 'PageDown', 'End', ' '].includes(event.key)) seekingEnd = true;
      }
      const options = { passive: true, capture: true, signal: signal.signal };
      port.addEventListener('wheel', event => {
        if (event.ctrlKey) return;
        if (event.deltaY < 0) takeOver();
        else if (event.deltaY > 0) seekingEnd = true;
      }, options);
      port.addEventListener('pointerdown', event => {
        if (event.target.closest('[data-composer-seat]')) return;
        if (event.pointerType === 'touch' || event.target === port) {
          suspended = true;
          takeOver();
          seekingEnd = true;
        } else if (event.target.closest('button') && !flow.contains(event.target)) {
          // The turn navigator and the return-to-bottom button live beside the flow.
          takeOver();
          seekingEnd = true;
        }
      }, options);
      const release = () => {
        if (suspended && port.scrollHeight - port.clientHeight - port.scrollTop <= 1) {
          following = true;
          readerPaused = false;
        }
        suspended = false;
      };
      window.addEventListener('pointerup', release, options);
      window.addEventListener('pointercancel', release, options);
      port.addEventListener('keydown', onKey, options);
      port.addEventListener('scroll', event => { if (event.target === port) sample(); }, options);
      function track() {
        followFrame = 0;
        sample();
        if ((live || performance.now() < settleUntil) && !readerPaused) followFrame = requestAnimationFrame(track);
      }
      function wake() {
        if (!followFrame) followFrame = requestAnimationFrame(track);
      }
      function updateRun() {
        const running = !!flow.querySelector(':scope > [role="status"], [data-streaming="true"]');
        if (live && !running && !readerPaused) {
          // The footer and compact transcript replace the live step in this commit.
          settleUntil = performance.now() + 600;
          sample();
        }
        live = running;
        if (live && !readerPaused) following = true;
        wake();
      }
      // A new user message is a committed submission from any input method.
      // Rows prepended during history paging must not re-enable following.
      const userRow = '[data-chat-flow-kind="user"]';
      let newestUser = Array.from(flow.querySelectorAll(userRow)).at(-1);
      motion.addEventListener('change', reset, { signal: signal.signal });
      const tailSelector = '[data-turn-tail]';
      const buttons = new Set();
      function addShortcut(tail) {
        if (tail.closest('[data-chat-flow]') !== flow ||
            tail.querySelector(':scope > [data-dsh-reply-start]')) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.dshReplyStart = '';
        button.textContent = '回到开头';
        button.title = '回到这条回复的开头';
        button.style.cssText = 'align-self:flex-start;background:none;border:0;padding:2px 4px;color:inherit;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer';
        button.addEventListener('click', () => {
          const turn = CSS.escape(tail.dataset.turnTail);
          const steps = flow.querySelectorAll('[data-chat-flow-kind="assistant-step"][data-chat-turn="' + turn + '"]');
          // The last visible assistant step contains the closing answer. Earlier
          // steps may describe tools that ran before the answer was written.
          const answer = Array.from(steps).reverse().find(step => step.getClientRects().length && step.offsetHeight > 0);
          if (!answer) return;
          takeOver();
          const start = answer.getBoundingClientRect().top - port.getBoundingClientRect().top;
          port.scrollTo({ top: port.scrollTop + start - port.clientTop - 12,
                          behavior: motion.matches ? 'instant' : 'smooth' });
        });
        tail.append(button);
        buttons.add(button);
      }
      function inspectTails(node) {
        if (node.nodeType !== 1) return;
        if (node.matches(tailSelector)) addShortcut(node);
        else if (!node.closest('[data-chat-flow-kind="assistant-step"]')) {
          node.querySelectorAll(tailSelector).forEach(addShortcut);
        }
      }
      flow.querySelectorAll(tailSelector).forEach(addShortcut);
      const tails = new MutationObserver(records => {
        for (const record of records) {
          if (record.type === 'attributes') {
            if (record.attributeName !== 'data-turn-tail') continue;
            if (record.target.matches(tailSelector)) addShortcut(record.target);
            else record.target.querySelector(':scope > [data-dsh-reply-start]')?.remove();
          }
          else for (const node of record.addedNodes) {
            inspectTails(node);
            if (node.nodeType === 1 && node.matches(userRow) &&
                (!newestUser || !newestUser.isConnected ||
                 (newestUser.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING))) {
              newestUser = node;
              following = true;
              readerPaused = seekingEnd = false;
            }
          }
        }
        for (const button of buttons) if (!flow.contains(button)) buttons.delete(button);
        updateRun();
      });
      tails.observe(flow, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-turn-tail', 'data-streaming'] });
      const sizes = new ResizeObserver(sample);
      sizes.observe(flow);
      sizes.observe(port);
      const seat = port.querySelector('[data-composer-seat]');
      if (seat) sizes.observe(seat);
      updateRun();
      return () => {
        cancelAnimationFrame(followFrame);
        sizes.disconnect();
        tails.disconnect();
        for (const button of buttons) button.remove();
        signal.abort();
        reset();
      };
    }

    function apply(ctx) {
      ctx.effect(() => {
        const selector = '[data-conversation-scroll] [data-chat-flow]';
        const active = new Map();
        function scan(root) {
          const flows = root.matches?.(selector) ? [root] : root.querySelectorAll(selector);
          for (const flow of flows) {
            const port = flow.closest('[data-conversation-scroll]');
            if (port && flow.parentElement !== port && !active.has(flow)) {
              active.set(flow, mount(flow, port));
            }
          }
        }
        scan(document);
        const tree = new MutationObserver(records => {
          for (const [flow, dispose] of active) {
            if (!flow.isConnected) { dispose(); active.delete(flow); }
          }
          for (const record of records) {
            if (record.target.parentElement?.closest('[data-chat-flow]')) continue;
            for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
          }
        });
        tree.observe(document.documentElement, { subtree: true, childList: true });
        return () => { tree.disconnect(); for (const dispose of active.values()) dispose(); active.clear(); };
      });
    }
    return { apply };
  }
});
