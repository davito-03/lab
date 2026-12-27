/**
 * Conecta el panel #lab-panel-discord con la lógica de core.js.
 * integrate-lab.py lo mete en lab-tools.js, donde ya existen L, showToast y copyTextToClipboard.
 */
function initDiscordEmbed() {
  const panel = document.getElementById("lab-panel-discord");
  if (!panel) return;

  const lang = () => L("es", "en");

  // Submodos: Embed | Marcas de tiempo
  const submodeBtns = panel.querySelectorAll(".dce-submode-btn");
  const embedSubpanel = document.getElementById("dce-panel-embed");
  const tsSubpanel = document.getElementById("dce-panel-timestamps");

  function setSubmode(mode) {
    submodeBtns.forEach((btn) => {
      const active = btn.getAttribute("data-dce-mode") === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (embedSubpanel) embedSubpanel.hidden = mode !== "embed";
    if (tsSubpanel) tsSubpanel.hidden = mode !== "timestamps";
  }

  submodeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setSubmode(btn.getAttribute("data-dce-mode") || "embed");
    });
  });

  // ========================================================================
  // Constructor de embeds
  // ========================================================================
  const contentInput = document.getElementById("dce-content");
  const authorNameInput = document.getElementById("dce-author-name");
  const authorIconInput = document.getElementById("dce-author-icon");
  const authorUrlInput = document.getElementById("dce-author-url");
  const titleInput = document.getElementById("dce-title");
  const urlInput = document.getElementById("dce-url");
  const descInput = document.getElementById("dce-description");
  const colorPicker = document.getElementById("dce-color-picker");
  const colorHexInput = document.getElementById("dce-color-hex");
  const colorClearBtn = document.getElementById("dce-color-clear");
  const fieldsListEl = document.getElementById("dce-fields-list");
  const fieldsEmptyEl = document.getElementById("dce-fields-empty");
  const addFieldBtn = document.getElementById("dce-btn-add-field");
  const imageUrlInput = document.getElementById("dce-image-url");
  const thumbUrlInput = document.getElementById("dce-thumb-url");
  const footerTextInput = document.getElementById("dce-footer-text");
  const footerIconInput = document.getElementById("dce-footer-icon");
  const tsModeSelect = document.getElementById("dce-ts-mode");
  const tsCustomWrap = document.getElementById("dce-ts-custom-wrap");
  const tsCustomInput = document.getElementById("dce-ts-custom");

  const countContentEl = document.getElementById("dce-count-content");
  const countAuthorEl = document.getElementById("dce-count-author");
  const countTitleEl = document.getElementById("dce-count-title");
  const countDescEl = document.getElementById("dce-count-description");
  const countFieldsEl = document.getElementById("dce-count-fields");
  const countFooterEl = document.getElementById("dce-count-footer");
  const countTotalEl = document.getElementById("dce-count-total");
  const limitsPanelEl = document.getElementById("dce-limits-panel");
  const limitsIssuesEl = document.getElementById("dce-limits-issues");

  const warnMap = {
    authorIcon: document.getElementById("dce-warn-author-icon"),
    authorUrl: document.getElementById("dce-warn-author-url"),
    titleUrl: document.getElementById("dce-warn-title-url"),
    thumbnail: document.getElementById("dce-warn-thumbnail"),
    image: document.getElementById("dce-warn-image"),
    footerIcon: document.getElementById("dce-warn-footer-icon")
  };
  const warnColorEl = document.getElementById("dce-warn-color");

  const previewMsgTimeEl = document.getElementById("dce-preview-msg-time");
  const previewContentEl = document.getElementById("dce-preview-content");
  const previewEmbedEl = document.getElementById("dce-preview-embed");
  const previewEmptyEl = document.getElementById("dce-preview-empty");

  const importInput = document.getElementById("dce-import-input");
  const importBtn = document.getElementById("dce-btn-import");
  const importStatusEl = document.getElementById("dce-import-status");

  const exportJsonEl = document.getElementById("dce-export-json");
  const exportPyEl = document.getElementById("dce-export-py");
  const exportJsEl = document.getElementById("dce-export-js");

  let state = dceGetSampleEmbed(lang());

  function setBannerStatus(el, kind, message) {
    if (!el) return;
    el.textContent = message || "";
    if (kind && message) el.setAttribute("data-state", kind);
    else el.removeAttribute("data-state");
  }

  function updateCounterEl(el, current, max) {
    if (!el) return;
    el.textContent = `${current} / ${max}`;
    if (current > max) {
      el.setAttribute("data-state", "bad");
    } else if (current >= Math.floor(max * 0.9) && max > 0) {
      el.setAttribute("data-state", "warn");
    } else {
      el.removeAttribute("data-state");
    }
  }

  function formatIssueText(issue) {
    switch (issue.code) {
      case "content":
        return L(
          `El mensaje supera los ${issue.max} caracteres (${issue.current}).`,
          `Message text exceeds ${issue.max} characters (${issue.current}).`
        );
      case "authorName":
        return L(
          `El nombre del autor supera los ${issue.max} caracteres (${issue.current}).`,
          `Author name exceeds ${issue.max} characters (${issue.current}).`
        );
      case "title":
        return L(
          `El título supera los ${issue.max} caracteres (${issue.current}).`,
          `Title exceeds ${issue.max} characters (${issue.current}).`
        );
      case "description":
        return L(
          `La descripción supera los ${issue.max} caracteres (${issue.current}).`,
          `Description exceeds ${issue.max} characters (${issue.current}).`
        );
      case "fields":
        return L(
          `Hay ${issue.current} campos y el máximo oficial es ${issue.max}.`,
          `There are ${issue.current} fields and the official limit is ${issue.max}.`
        );
      case "fieldName":
        return L(
          `El nombre del campo ${issue.index + 1} supera los ${issue.max} caracteres (${issue.current}).`,
          `Field ${issue.index + 1} name exceeds ${issue.max} characters (${issue.current}).`
        );
      case "fieldValue":
        return L(
          `El valor del campo ${issue.index + 1} supera los ${issue.max} caracteres (${issue.current}).`,
          `Field ${issue.index + 1} value exceeds ${issue.max} characters (${issue.current}).`
        );
      case "footerText":
        return L(
          `El pie supera los ${issue.max} caracteres (${issue.current}).`,
          `Footer text exceeds ${issue.max} characters (${issue.current}).`
        );
      case "totalEmbed":
        return L(
          `El total del embed supera los ${issue.max} caracteres oficiales (${issue.current}).`,
          `Embed total exceeds the ${issue.max}-character limit (${issue.current}).`
        );
      default:
        return "";
    }
  }

  function formatEmbedFooterTimestamp(isoStr) {
    if (!isoStr) return "";
    const date = new Date(isoStr);
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    const locale = L("es-ES", "en-GB");
    if (sameDay) {
      const hm = new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(date);
      return L(`Hoy a las ${hm}`, `Today at ${hm}`);
    }
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(date);
  }

  function attachImageFallback(imgEl, label, onHide) {
    imgEl.addEventListener("error", () => {
      const parent = imgEl.parentElement;
      if (!parent) return;
      if (imgEl.classList.contains("dce-embed-image")) {
        const notice = document.createElement("div");
        notice.className = "dce-embed-img-error";
        notice.textContent = L(
          `No se ha podido cargar ${label} en la vista previa (la URL sigue exportándose).`,
          `Could not load ${label} in preview (URL is still included in exports).`
        );
        parent.replaceChild(notice, imgEl);
      } else {
        imgEl.hidden = true;
        if (typeof onHide === "function") onHide();
      }
    });
  }

  function syncFormFromState() {
    if (contentInput) contentInput.value = state.content;
    if (authorNameInput) authorNameInput.value = state.author.name;
    if (authorIconInput) authorIconInput.value = state.author.iconUrl;
    if (authorUrlInput) authorUrlInput.value = state.author.url;
    if (titleInput) titleInput.value = state.title;
    if (urlInput) urlInput.value = state.url;
    if (descInput) descInput.value = state.description;

    if (state.colorEnabled && state.colorHex) {
      const parsed = dceParseColor(state.colorHex);
      if (parsed.valid && !parsed.empty) {
        if (colorPicker) colorPicker.value = parsed.hex;
        if (colorHexInput) colorHexInput.value = parsed.hex;
      }
    } else {
      if (colorHexInput) colorHexInput.value = "";
    }
    if (warnColorEl) warnColorEl.textContent = "";

    if (imageUrlInput) imageUrlInput.value = state.imageUrl;
    if (thumbUrlInput) thumbUrlInput.value = state.thumbnailUrl;
    if (footerTextInput) footerTextInput.value = state.footer.text;
    if (footerIconInput) footerIconInput.value = state.footer.iconUrl;

    if (tsModeSelect) tsModeSelect.value = state.timestampMode;
    if (tsCustomWrap) tsCustomWrap.hidden = state.timestampMode !== "custom";
    if (tsCustomInput) tsCustomInput.value = state.timestampCustom || "";

    renderFieldsForm();
    renderAllOutputs();
  }

  function renderFieldsForm() {
    if (!fieldsListEl) return;
    fieldsListEl.innerHTML = "";
    if (fieldsEmptyEl) fieldsEmptyEl.hidden = state.fields.length > 0;

    state.fields.forEach((field, idx) => {
      const card = document.createElement("div");
      card.className = "dce-field-card";

      const nameId = `dce-field-name-${idx}`;
      const valId = `dce-field-val-${idx}`;
      const inlineId = `dce-field-inline-${idx}`;
      const nameCountId = `dce-field-cname-${idx}`;
      const valCountId = `dce-field-cval-${idx}`;

      const top = document.createElement("div");
      top.className = "dce-field-card-top";

      const badge = document.createElement("span");
      badge.className = "dce-field-index";
      badge.textContent = L(`Campo ${idx + 1}`, `Field ${idx + 1}`);

      const actions = document.createElement("div");
      actions.className = "dce-field-actions";

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "dce-icon-btn";
      upBtn.textContent = L("Subir", "Up");
      upBtn.setAttribute("aria-label", L(`Subir campo ${idx + 1}`, `Move field ${idx + 1} up`));
      upBtn.disabled = idx === 0;
      upBtn.addEventListener("click", () => {
        if (idx === 0) return;
        const moved = state.fields.splice(idx, 1)[0];
        state.fields.splice(idx - 1, 0, moved);
        renderFieldsForm();
        renderAllOutputs();
        const target = fieldsListEl.querySelectorAll(".dce-field-card")[idx - 1]?.querySelector(".dce-icon-btn");
        if (target && !target.disabled) target.focus();
      });

      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "dce-icon-btn";
      downBtn.textContent = L("Bajar", "Down");
      downBtn.setAttribute("aria-label", L(`Bajar campo ${idx + 1}`, `Move field ${idx + 1} down`));
      downBtn.disabled = idx === state.fields.length - 1;
      downBtn.addEventListener("click", () => {
        if (idx >= state.fields.length - 1) return;
        const moved = state.fields.splice(idx, 1)[0];
        state.fields.splice(idx + 1, 0, moved);
        renderFieldsForm();
        renderAllOutputs();
        const btns = fieldsListEl.querySelectorAll(".dce-field-card")[idx + 1]?.querySelectorAll(".dce-icon-btn");
        if (btns && btns[1] && !btns[1].disabled) btns[1].focus();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "dce-icon-btn is-danger";
      delBtn.textContent = L("Quitar", "Remove");
      delBtn.setAttribute("aria-label", L(`Quitar campo ${idx + 1}`, `Remove field ${idx + 1}`));
      delBtn.addEventListener("click", () => {
        state.fields.splice(idx, 1);
        renderFieldsForm();
        renderAllOutputs();
        if (addFieldBtn) addFieldBtn.focus();
      });

      actions.append(upBtn, downBtn, delBtn);
      top.append(badge, actions);

      // Nombre del campo
      const nameGroup = document.createElement("div");
      nameGroup.className = "lab-control-group";
      const nameLabel = document.createElement("label");
      nameLabel.className = "lab-control-label";
      nameLabel.setAttribute("for", nameId);
      const nameSpan = document.createElement("span");
      nameSpan.textContent = L("Nombre", "Name");
      const nameCounter = document.createElement("span");
      nameCounter.className = "dce-counter";
      nameCounter.id = nameCountId;
      nameLabel.append(nameSpan, nameCounter);

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "lab-text-input dce-input";
      nameInput.id = nameId;
      nameInput.value = field.name;
      nameInput.placeholder = L("Nombre del campo", "Field name");
      nameInput.autocomplete = "off";
      nameInput.addEventListener("input", () => {
        state.fields[idx].name = nameInput.value;
        updateCounterEl(nameCounter, nameInput.value.length, DCE_LIMITS.fieldName);
        renderAllOutputs();
      });
      nameGroup.append(nameLabel, nameInput);

      // Valor del campo
      const valGroup = document.createElement("div");
      valGroup.className = "lab-control-group";
      const valLabel = document.createElement("label");
      valLabel.className = "lab-control-label";
      valLabel.setAttribute("for", valId);
      const valSpan = document.createElement("span");
      valSpan.textContent = L("Valor", "Value");
      const valCounter = document.createElement("span");
      valCounter.className = "dce-counter";
      valCounter.id = valCountId;
      valLabel.append(valSpan, valCounter);

      const valArea = document.createElement("textarea");
      valArea.className = "lab-hash-textarea dce-textarea";
      valArea.id = valId;
      valArea.rows = 2;
      valArea.value = field.value;
      valArea.placeholder = L("Contenido del campo (admite Markdown)", "Field value (supports Markdown)");
      valArea.autocomplete = "off";
      valArea.addEventListener("input", () => {
        state.fields[idx].value = valArea.value;
        updateCounterEl(valCounter, valArea.value.length, DCE_LIMITS.fieldValue);
        renderAllOutputs();
      });
      valGroup.append(valLabel, valArea);

      // Casilla «en línea»
      const inlineLabel = document.createElement("label");
      inlineLabel.className = "lab-checkbox-label";
      inlineLabel.setAttribute("for", inlineId);
      const inlineChk = document.createElement("input");
      inlineChk.type = "checkbox";
      inlineChk.id = inlineId;
      inlineChk.checked = Boolean(field.inline);
      inlineChk.addEventListener("change", () => {
        state.fields[idx].inline = inlineChk.checked;
        renderAllOutputs();
      });
      const inlineText = document.createElement("span");
      inlineText.textContent = L("En línea (hasta 3 por fila)", "Inline (up to 3 per row)");
      inlineLabel.append(inlineChk, inlineText);

      updateCounterEl(nameCounter, field.name.length, DCE_LIMITS.fieldName);
      updateCounterEl(valCounter, field.value.length, DCE_LIMITS.fieldValue);

      card.append(top, nameGroup, valGroup, inlineLabel);
      fieldsListEl.appendChild(card);
    });

    if (addFieldBtn) {
      addFieldBtn.disabled = state.fields.length >= DCE_LIMITS.fields;
    }
  }

  function renderLimitsAndWarnings(urlWarnings) {
    const limits = dceComputeLimits(state);
    updateCounterEl(countContentEl, limits.counts.content, DCE_LIMITS.content);
    updateCounterEl(countAuthorEl, limits.counts.authorName, DCE_LIMITS.authorName);
    updateCounterEl(countTitleEl, limits.counts.title, DCE_LIMITS.title);
    updateCounterEl(countDescEl, limits.counts.description, DCE_LIMITS.description);
    updateCounterEl(countFieldsEl, limits.counts.fieldCount, DCE_LIMITS.fields);
    updateCounterEl(countFooterEl, limits.counts.footerText, DCE_LIMITS.footerText);
    updateCounterEl(countTotalEl, limits.counts.totalEmbed, DCE_LIMITS.totalEmbed);

    if (addFieldBtn) {
      addFieldBtn.disabled = state.fields.length >= DCE_LIMITS.fields;
    }

    // Avisos por URL no http(s)
    Object.values(warnMap).forEach((el) => {
      if (el) el.textContent = "";
    });
    urlWarnings.forEach((w) => {
      const target = warnMap[w.key];
      if (!target) return;
      target.textContent = w.kind === "image"
        ? L(
            "URL ignorada: las imágenes deben empezar por http:// o https://.",
            "URL ignored: image URLs must start with http:// or https://."
          )
        : L(
            "Enlace ignorado: debe empezar por http:// o https://.",
            "Link ignored: URLs must start with http:// or https://."
          );
    });

    if (limitsPanelEl && limitsIssuesEl) {
      limitsIssuesEl.innerHTML = "";
      limits.issues.forEach((issue) => {
        const div = document.createElement("div");
        div.className = "dce-limit-issue is-bad";
        div.textContent = formatIssueText(issue);
        limitsIssuesEl.appendChild(div);
      });

      if (urlWarnings.length) {
        const div = document.createElement("div");
        div.className = "dce-limit-issue is-warn";
        div.textContent = L(
          `${urlWarnings.length} URL(s) no http(s) ignoradas en la vista previa y la exportación.`,
          `${urlWarnings.length} non-http(s) URL(s) ignored in preview and exports.`
        );
        limitsIssuesEl.appendChild(div);
      }

      if (state.fields.length === DCE_LIMITS.fields) {
        const div = document.createElement("div");
        div.className = "dce-limit-issue is-warn";
        div.textContent = L(
          "Has alcanzado el límite oficial de 25 campos por embed.",
          "You have reached the official limit of 25 fields per embed."
        );
        limitsIssuesEl.appendChild(div);
      }

      if (limits.embedExceeded || limits.contentExceeded) {
        limitsPanelEl.setAttribute("data-state", "bad");
      } else if (urlWarnings.length > 0 || limits.counts.totalEmbed >= Math.floor(DCE_LIMITS.totalEmbed * 0.9)) {
        limitsPanelEl.setAttribute("data-state", "warn");
      } else {
        limitsPanelEl.removeAttribute("data-state");
      }
    }
  }

  function renderPreview(nowDate) {
    const l = lang();
    const nowMs = nowDate.getTime();
    if (previewMsgTimeEl) {
      previewMsgTimeEl.textContent = formatEmbedFooterTimestamp(nowDate.toISOString());
    }

    if (previewContentEl) {
      previewContentEl.innerHTML = state.content
        ? dceRenderDiscordMarkdown(state.content, { lang: l, nowMs })
        : "";
    }

    if (!previewEmbedEl) return;
    previewEmbedEl.innerHTML = "";

    const authorIconCheck = dceValidateHttpUrl(state.author.iconUrl);
    const authorUrlCheck = dceValidateHttpUrl(state.author.url);
    const titleUrlCheck = dceValidateHttpUrl(state.url);
    const thumbCheck = dceValidateHttpUrl(state.thumbnailUrl);
    const imageCheck = dceValidateHttpUrl(state.imageUrl);
    const footerIconCheck = dceValidateHttpUrl(state.footer.iconUrl);
    const tsIso = dceResolveTimestampIso(state, nowDate);
    const hasFields = state.fields.some((f) => f.name !== "" || f.value !== "");
    const hasAuthor = Boolean(state.author.name);
    const hasTitle = Boolean(state.title);
    const hasDesc = Boolean(state.description);
    const hasThumb = thumbCheck.valid && !thumbCheck.empty;
    const hasImage = imageCheck.valid && !imageCheck.empty;
    const hasFooter = Boolean(state.footer.text) || Boolean(tsIso);

    const hasEmbedContent = hasAuthor || hasTitle || hasDesc || hasFields || hasThumb || hasImage || hasFooter;

    if (previewEmptyEl) {
      previewEmptyEl.hidden = Boolean(state.content || hasEmbedContent);
      previewEmptyEl.textContent = L(
        "Escribe algo en el mensaje o en el embed para ver la vista previa.",
        "Enter some message text or embed fields to see the live preview."
      );
    }

    if (!hasEmbedContent) {
      previewEmbedEl.style.borderLeftColor = "";
      return;
    }

    if (state.colorEnabled) {
      const parsedColor = dceParseColor(state.colorHex);
      previewEmbedEl.style.borderLeftColor = parsedColor.valid && !parsedColor.empty ? parsedColor.hex : "#1e1f22";
    } else {
      previewEmbedEl.style.borderLeftColor = "#1e1f22";
    }

    const grid = document.createElement("div");
    grid.className = "dce-embed-grid" + (hasThumb ? " has-thumb" : "");

    const mainCol = document.createElement("div");
    mainCol.className = "dce-embed-main";

    if (hasAuthor) {
      const authorEl = document.createElement("div");
      authorEl.className = "dce-embed-author";
      if (authorIconCheck.valid && !authorIconCheck.empty) {
        const iconImg = document.createElement("img");
        iconImg.className = "dce-embed-author-icon";
        iconImg.alt = "";
        iconImg.src = authorIconCheck.url;
        attachImageFallback(iconImg, L("el icono del autor", "the author icon"));
        authorEl.appendChild(iconImg);
      }
      if (authorUrlCheck.valid && !authorUrlCheck.empty) {
        const a = document.createElement("a");
        a.href = authorUrlCheck.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = state.author.name;
        authorEl.appendChild(a);
      } else {
        const span = document.createElement("span");
        span.textContent = state.author.name;
        authorEl.appendChild(span);
      }
      mainCol.appendChild(authorEl);
    }

    if (hasTitle) {
      const titleEl = document.createElement("div");
      titleEl.className = "dce-embed-title";
      const titleHtml = dceRenderInlineMarkdown(state.title, { allowLinks: false, lang: l, nowMs });
      if (titleUrlCheck.valid && !titleUrlCheck.empty) {
        const a = document.createElement("a");
        a.href = titleUrlCheck.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.innerHTML = titleHtml;
        titleEl.appendChild(a);
      } else {
        titleEl.innerHTML = titleHtml;
      }
      mainCol.appendChild(titleEl);
    }

    if (hasDesc) {
      const descEl = document.createElement("div");
      descEl.className = "dce-embed-desc";
      descEl.innerHTML = dceRenderDiscordMarkdown(state.description, { lang: l, nowMs });
      mainCol.appendChild(descEl);
    }

    if (hasFields) {
      const activeFields = state.fields.filter((f) => f.name !== "" || f.value !== "");
      const rows = dceGroupEmbedFields(activeFields);
      const fieldsWrap = document.createElement("div");
      fieldsWrap.className = "dce-embed-fields";
      rows.forEach((row) => {
        row.items.forEach((item) => {
          const box = document.createElement("div");
          box.className = `dce-embed-field span-${item.colSpan}`;
          const fName = document.createElement("div");
          fName.className = "dce-embed-field-name";
          fName.innerHTML = item.field.name
            ? dceRenderInlineMarkdown(item.field.name, { allowLinks: false, lang: l, nowMs })
            : "\u200b";
          const fVal = document.createElement("div");
          fVal.className = "dce-embed-field-val";
          fVal.innerHTML = item.field.value
            ? dceRenderDiscordMarkdown(item.field.value, { lang: l, nowMs })
            : "\u200b";
          box.append(fName, fVal);
          fieldsWrap.appendChild(box);
        });
      });
      mainCol.appendChild(fieldsWrap);
    }

    grid.appendChild(mainCol);

    if (hasThumb) {
      const thumbWrap = document.createElement("div");
      thumbWrap.className = "dce-embed-thumb-wrap";
      const thumbImg = document.createElement("img");
      thumbImg.className = "dce-embed-thumb";
      thumbImg.alt = L("Miniatura del embed", "Embed thumbnail");
      thumbImg.src = thumbCheck.url;
      attachImageFallback(thumbImg, L("la miniatura", "the thumbnail"), () => {
        thumbWrap.hidden = true;
        grid.classList.remove("has-thumb");
      });
      thumbWrap.appendChild(thumbImg);
      grid.appendChild(thumbWrap);
    }

    if (hasImage) {
      const imgWrap = document.createElement("div");
      imgWrap.className = "dce-embed-image-wrap";
      const img = document.createElement("img");
      img.className = "dce-embed-image";
      img.alt = L("Imagen del embed", "Embed image");
      img.src = imageCheck.url;
      attachImageFallback(img, L("la imagen", "the image"));
      imgWrap.appendChild(img);
      grid.appendChild(imgWrap);
    }

    if (hasFooter) {
      const footerEl = document.createElement("div");
      footerEl.className = "dce-embed-footer";
      if (state.footer.text && footerIconCheck.valid && !footerIconCheck.empty) {
        const fImg = document.createElement("img");
        fImg.className = "dce-embed-footer-icon";
        fImg.alt = "";
        fImg.src = footerIconCheck.url;
        attachImageFallback(fImg, L("el icono del pie", "the footer icon"));
        footerEl.appendChild(fImg);
      }
      const parts = [];
      if (state.footer.text) parts.push(state.footer.text);
      if (tsIso) parts.push(formatEmbedFooterTimestamp(tsIso));
      const textSpan = document.createElement("span");
      textSpan.textContent = parts.join(" • ");
      footerEl.appendChild(textSpan);
      grid.appendChild(footerEl);
    }

    previewEmbedEl.appendChild(grid);
  }

  function renderExports(nowDate) {
    const payload = dceBuildWebhookPayload(state, nowDate);
    if (exportJsonEl) exportJsonEl.textContent = JSON.stringify(payload, null, 2);
    if (exportPyEl) exportPyEl.textContent = dceGenerateDiscordPy(state, nowDate);
    if (exportJsEl) exportJsEl.textContent = dceGenerateDiscordJs(state, nowDate);
  }

  function renderAllOutputs() {
    const nowDate = new Date();
    const urlWarnings = dceCollectUrlWarnings(state);
    renderLimitsAndWarnings(urlWarnings);
    renderPreview(nowDate);
    renderExports(nowDate);
  }

  contentInput?.addEventListener("input", () => {
    state.content = contentInput.value;
    renderAllOutputs();
  });
  authorNameInput?.addEventListener("input", () => {
    state.author.name = authorNameInput.value;
    renderAllOutputs();
  });
  authorIconInput?.addEventListener("input", () => {
    state.author.iconUrl = authorIconInput.value;
    renderAllOutputs();
  });
  authorUrlInput?.addEventListener("input", () => {
    state.author.url = authorUrlInput.value;
    renderAllOutputs();
  });
  titleInput?.addEventListener("input", () => {
    state.title = titleInput.value;
    renderAllOutputs();
  });
  urlInput?.addEventListener("input", () => {
    state.url = urlInput.value;
    renderAllOutputs();
  });
  descInput?.addEventListener("input", () => {
    state.description = descInput.value;
    renderAllOutputs();
  });

  colorPicker?.addEventListener("input", () => {
    state.colorEnabled = true;
    state.colorHex = colorPicker.value;
    if (colorHexInput) colorHexInput.value = colorPicker.value;
    if (warnColorEl) warnColorEl.textContent = "";
    renderAllOutputs();
  });

  colorHexInput?.addEventListener("input", () => {
    const raw = colorHexInput.value.trim();
    if (!raw) {
      state.colorEnabled = false;
      state.colorHex = "";
      if (warnColorEl) warnColorEl.textContent = "";
      renderAllOutputs();
      return;
    }
    const parsed = dceParseColor(raw);
    if (parsed.valid && !parsed.empty) {
      state.colorEnabled = true;
      state.colorHex = parsed.hex;
      if (colorPicker) colorPicker.value = parsed.hex;
      if (warnColorEl) warnColorEl.textContent = "";
      renderAllOutputs();
    } else if (warnColorEl) {
      warnColorEl.textContent = L(
        "Usa un hexadecimal válido, por ejemplo #5865f2.",
        "Use a valid hex color, e.g. #5865f2."
      );
    }
  });

  colorClearBtn?.addEventListener("click", () => {
    state.colorEnabled = false;
    state.colorHex = "";
    if (colorHexInput) colorHexInput.value = "";
    if (warnColorEl) warnColorEl.textContent = "";
    renderAllOutputs();
  });

  addFieldBtn?.addEventListener("click", () => {
    if (state.fields.length >= DCE_LIMITS.fields) return;
    state.fields.push({ name: "", value: "", inline: false });
    const newIndex = state.fields.length - 1;
    renderFieldsForm();
    renderAllOutputs();
    const newNameInput = document.getElementById(`dce-field-name-${newIndex}`);
    if (newNameInput) newNameInput.focus();
  });

  imageUrlInput?.addEventListener("input", () => {
    state.imageUrl = imageUrlInput.value;
    renderAllOutputs();
  });
  thumbUrlInput?.addEventListener("input", () => {
    state.thumbnailUrl = thumbUrlInput.value;
    renderAllOutputs();
  });
  footerTextInput?.addEventListener("input", () => {
    state.footer.text = footerTextInput.value;
    renderAllOutputs();
  });
  footerIconInput?.addEventListener("input", () => {
    state.footer.iconUrl = footerIconInput.value;
    renderAllOutputs();
  });

  tsModeSelect?.addEventListener("change", () => {
    state.timestampMode = tsModeSelect.value;
    if (state.timestampMode === "custom") {
      if (tsCustomWrap) tsCustomWrap.hidden = false;
      if (!state.timestampCustom) {
        state.timestampCustom = dceToDatetimeLocalValue(new Date());
        if (tsCustomInput) tsCustomInput.value = state.timestampCustom;
      }
    } else if (tsCustomWrap) {
      tsCustomWrap.hidden = true;
    }
    renderAllOutputs();
  });

  tsCustomInput?.addEventListener("input", () => {
    state.timestampCustom = tsCustomInput.value;
    renderAllOutputs();
  });

  document.getElementById("dce-btn-sample")?.addEventListener("click", () => {
    state = dceGetSampleEmbed(lang());
    setBannerStatus(importStatusEl, null, "");
    syncFormFromState();
  });

  document.getElementById("dce-btn-clear")?.addEventListener("click", () => {
    state = dceNormalizeEmbedState({ colorEnabled: false, timestampMode: "none" });
    setBannerStatus(importStatusEl, null, "");
    syncFormFromState();
  });

  importBtn?.addEventListener("click", () => {
    const res = dceImportEmbedJson(importInput ? importInput.value : "", lang());
    if (!res.ok) {
      setBannerStatus(importStatusEl, "bad", res.error);
      return;
    }
    state = res.state;
    syncFormFromState();
    if (res.warnings && res.warnings.length) {
      setBannerStatus(importStatusEl, "warn", res.warnings.join(" "));
    } else {
      setBannerStatus(
        importStatusEl,
        "ok",
        L("JSON importado en el formulario.", "JSON imported into the form.")
      );
    }
  });

  // ========================================================================
  // Marcas de tiempo
  // ========================================================================
  const tsDatetimeInput = document.getElementById("dce-ts-datetime");
  const tsNowBtn = document.getElementById("dce-ts-now");
  const tsTzEl = document.getElementById("dce-ts-tz");
  const tsUnixReadoutEl = document.getElementById("dce-ts-unix-readout");
  const tsPasteInput = document.getElementById("dce-ts-paste");
  const tsPasteStatusEl = document.getElementById("dce-ts-paste-status");
  const tsListEl = document.getElementById("dce-ts-list");

  let tsUnixSec = Math.floor(Date.now() / 1000);
  let tsHighlightedFormat = null;

  function formatTzLabel(date) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local";
    const offsetMin = -date.getTimezoneOffset();
    const sign = offsetMin >= 0 ? "+" : "-";
    const absMin = Math.abs(offsetMin);
    const hh = Math.floor(absMin / 60);
    const mm = absMin % 60;
    const utcStr = mm ? `UTC${sign}${hh}:${String(mm).padStart(2, "0")}` : `UTC${sign}${hh}`;
    return `${tz} (${utcStr})`;
  }

  function tsFormatMeta(fmt) {
    switch (fmt) {
      case "t":
        return L("Hora corta", "Short time");
      case "T":
        return L("Hora larga", "Long time");
      case "d":
        return L("Fecha corta", "Short date");
      case "D":
        return L("Fecha larga", "Long date");
      case "f":
        return L("Fecha y hora cortas", "Short date and time");
      case "F":
        return L("Fecha y hora largas", "Long date and time");
      case "R":
        return L("Tiempo relativo", "Relative time");
      default:
        return "";
    }
  }

  function renderTimestampsUI() {
    const refDate = new Date(tsUnixSec * 1000);
    if (tsTzEl) tsTzEl.textContent = formatTzLabel(refDate);
    if (tsUnixReadoutEl) tsUnixReadoutEl.textContent = String(tsUnixSec);
    if (!tsListEl) return;

    const entries = dceGetAllTimestampPreviews(tsUnixSec, lang(), Date.now());
    tsListEl.innerHTML = "";

    entries.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "dce-ts-row" + (tsHighlightedFormat === entry.format ? " is-highlighted" : "");

      const meta = document.createElement("div");
      meta.className = "dce-ts-meta";
      const badge = document.createElement("span");
      badge.className = "dce-ts-code";
      badge.textContent = `:${entry.format}`;
      const name = document.createElement("span");
      name.className = "dce-ts-name";
      name.textContent = tsFormatMeta(entry.format);
      meta.append(badge, name);

      const tagCode = document.createElement("code");
      tagCode.className = "dce-ts-tag";
      tagCode.textContent = entry.tag;

      const previewSpan = document.createElement("span");
      previewSpan.className = "dce-ts-preview";
      previewSpan.setAttribute("data-dce-ts-preview", entry.format);
      previewSpan.textContent = entry.preview;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn-copy-hash";
      copyBtn.textContent = L("Copiar", "Copy");
      copyBtn.setAttribute("aria-label", L(`Copiar ${entry.tag}`, `Copy ${entry.tag}`));
      copyBtn.addEventListener("click", () => {
        copyTextToClipboard(entry.tag);
      });

      row.append(previewSpan, meta, tagCode, copyBtn);
      tsListEl.appendChild(row);
    });
  }

  function setTimestampDate(date, updateDatetimeInput) {
    tsUnixSec = Math.floor(date.getTime() / 1000);
    if (updateDatetimeInput && tsDatetimeInput) {
      tsDatetimeInput.value = dceToDatetimeLocalValue(date);
    }
    renderTimestampsUI();
  }

  tsDatetimeInput?.addEventListener("input", () => {
    const d = dceFromDatetimeLocalValue(tsDatetimeInput.value);
    if (!d) return;
    tsHighlightedFormat = null;
    setBannerStatus(tsPasteStatusEl, null, "");
    setTimestampDate(d, false);
  });

  tsNowBtn?.addEventListener("click", () => {
    tsHighlightedFormat = null;
    if (tsPasteInput) tsPasteInput.value = "";
    setBannerStatus(tsPasteStatusEl, null, "");
    setTimestampDate(new Date(), true);
  });

  tsPasteInput?.addEventListener("input", () => {
    const res = dceParseTimestampInput(tsPasteInput.value, lang());
    if (!res.ok) {
      tsHighlightedFormat = null;
      if (res.empty) {
        setBannerStatus(tsPasteStatusEl, null, "");
        renderTimestampsUI();
      } else {
        setBannerStatus(tsPasteStatusEl, "bad", res.error);
      }
      return;
    }

    tsHighlightedFormat = res.format;
    setTimestampDate(res.date, true);
    if (res.unit === "ms") {
      setBannerStatus(
        tsPasteStatusEl,
        "ok",
        L(`Interpretado como milisegundos (${res.unixSec} s).`, `Parsed as milliseconds (${res.unixSec} s).`)
      );
    } else if (res.unit === "tag") {
      setBannerStatus(
        tsPasteStatusEl,
        "ok",
        res.format
          ? L(`Marca Discord detectada con formato :${res.format}.`, `Detected Discord tag with :${res.format} format.`)
          : L("Marca Discord detectada.", "Detected Discord tag.")
      );
    } else {
      setBannerStatus(
        tsPasteStatusEl,
        "ok",
        L("Interpretado como timestamp Unix en segundos.", "Parsed as Unix timestamp in seconds.")
      );
    }
  });

  // Exportación: un bloque y un botón por lenguaje
  const exportBtns = panel.querySelectorAll("[data-dce-export]");
  const exportEls = { json: exportJsonEl, py: exportPyEl, js: exportJsEl };
  let exportLang = "json";
  exportBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      exportLang = btn.getAttribute("data-dce-export");
      exportBtns.forEach((b) => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      Object.keys(exportEls).forEach((key) => {
        if (exportEls[key]) exportEls[key].hidden = key !== exportLang;
      });
    });
  });
  document.getElementById("dce-export-copy")?.addEventListener("click", () => {
    const el = exportEls[exportLang];
    if (el && el.textContent) copyTextToClipboard(el.textContent);
  });

  // Botón de copiar el timestamp Unix
  panel.querySelectorAll("[data-dce-copy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-dce-copy");
      const el = targetId ? document.getElementById(targetId) : null;
      if (!el || !el.textContent || el.textContent === "—") return;
      copyTextToClipboard(el.textContent);
    });
  });

  // El formato relativo (:R) se actualiza cada segundo
  const relTimer = setInterval(() => {
    if (!document.contains(panel)) {
      clearInterval(relTimer);
      return;
    }
    const relEl = tsListEl ? tsListEl.querySelector('[data-dce-ts-preview="R"]') : null;
    if (relEl) {
      relEl.textContent = dceFormatDiscordTimestamp(tsUnixSec, "R", lang(), Date.now());
    }
  }, 1000);

  // Al cambiar de idioma se vuelven a escribir los textos generados aquí
  window.addEventListener("davito:langchange", () => {
    renderFieldsForm();
    renderAllOutputs();
    renderTimestampsUI();
    if (tsPasteInput && tsPasteInput.value.trim()) {
      tsPasteInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  syncFormFromState();
  setTimestampDate(new Date(), true);
}
