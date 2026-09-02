import client from './axios';

export const initEditor = () => {
    const preloadedEl = document.getElementById('preloaded-data');
    if (!preloadedEl) return;

    const FLOAT_KEYS = new Set(["jobLevels", "jobSlots", "date", "lastupdate", "refillStartTime", "metalZoneUnlockTime", "questClearDate"]);
    const JOB_LEVEL_BITS = 12;
    const LEVEL_CAP = 90;
    const ITEM_SLOTS = 181;
    const MAX_STACK = 999;
    const WALLET = ["coins", "energy", "freeEnergy", "energyAppStore", "energyGooglePlay", "energyAndApp"];

    let document_: any = null;
    let accountId: string | null = null;
    let names: { characters: Record<string, string>, items: Record<string, string> } = { characters: {}, items: {} };

    const nameFor = (kind: 'characters' | 'items', id: number | string) => {
        const found = names[kind] && names[kind][String(id)];
        return found ? `${found} (${id})` : String(id);
    };

    const escapeHtml = (value: any) => String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[character as keyof typeof escapeMap] || character));

    const escapeMap = {
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };

    const $ = <T extends HTMLElement>(id: string) => {
        const el = document.querySelector<T>(`#${id}`);
        if(!el){
            throw new Error(`Element with id ${id} not found`)
        }

        return el;
    }
    const account = () => document_.accounts[accountId!];
    const userdata = () => account().userdata;

    const JOB_LEVEL_SCALE = Math.pow(2, JOB_LEVEL_BITS);
    const decodeLevel = (packed: number) => {
        const value = Math.trunc(packed);
        return [value % JOB_LEVEL_SCALE, Math.floor(value / JOB_LEVEL_SCALE)];
    };
    const encodeLevel = (level: number, progression: number) => progression * JOB_LEVEL_SCALE + level;

    const decodeProgress = (code: number) => [(code & 0xFFFF) >> 6, code & 0x3F];
    const encodeProgress = (code: number, chapter: number, section: number) =>
        (code & ~0xFFFF) | ((chapter & 0x3FF) << 6) | (section & 0x3F);

    function check() {
        const data = userdata();
        const findings: [string, string, string][] = [];
        const roster = new Set((data.chrdata || []).map((row: any) => row.id));
        if (roster.size !== (data.chrdata || []).length) findings.push(["error", "chrdata", "a character id appears more than once"]);
        for (const name of ["teamMembers", "teamMembers_VS"]) {
            const missing = [...new Set((data[name] || []).filter((member: number) => member && !roster.has(member)))];
            if (missing.length) findings.push(["error", name, `party names ${missing.join(", ")}, which the roster does not contain`]);
        }
        if (Array.isArray(data.itemList) && data.itemList.length !== ITEM_SLOTS) {
            findings.push(["error", "itemList", `${data.itemList.length} slots; the client's shape is exactly ${ITEM_SLOTS}`]);
        }
        (data.chrdata || []).forEach((row: any, index: number) => {
            const [level] = decodeLevel((row.jobLevels || [0])[0]);
            if (level > LEVEL_CAP) findings.push(["error", `chrdata[${index}]`, `decodes to level ${level}, above the cap of ${LEVEL_CAP}`]);
        });
        if (Object.keys(account().tutorial_requests || {}).length) {
            findings.push(["warning", "tutorial_requests", "cached responses remain; apply with --clear-replay-cache if an edited value is one they already returned"]);
        }
        const target = $("findings");
        if (!findings.length) {
            target.innerHTML = `<div class="finding sev-ok">Nothing wrong found. Python checks it again on apply.</div>`;
        } else {
            target.innerHTML = findings
                .map(([severity, field, message]) => `<div class="finding sev-${severity}"><b>${escapeHtml(field)}</b> — ${escapeHtml(message)}</div>`)
                .join("");
        }
        exportButton.disabled = findings.some(([severity]) => severity === "error");
    }

    function render() {
        const data = userdata();
        $("username").value = account().username || "";
        const [chapter, section] = decodeProgress(data.progressCode || 0);
        $("chapter").value = chapter;
        $("sectionNo").value = section;
        for (const field of ["coins", "energy", "freeEnergy"]) $(field).value = data[field] ?? 0;

        const body = $("roster").querySelector("tbody");
        body.innerHTML = "";
        (data.chrdata || []).forEach((row: any, index: number) => {
            const [level, progression] = decodeLevel((row.jobLevels || [0])[0]);
            const tr = document.createElement("tr");
            tr.innerHTML =
                `<td>${escapeHtml(nameFor("characters", row.id))}</td><td>${escapeHtml(String(row.jobID ?? 0))}</td>` +
                `<td><input type="number" min="0" max="${LEVEL_CAP}" value="${level}" data-index="${index}" data-part="level"></td>` +
                `<td><input type="number" min="0" value="${progression}" data-index="${index}" data-part="progression"></td>` +
                `<td><input type="number" min="0" value="${row.skillBoost ?? 0}" data-index="${index}" data-part="skillBoost"></td>` +
                `<td><input type="number" min="0" max="1000" value="${row.luck ?? 0}" data-index="${index}" data-part="luck"></td>` +
                `<td><button data-remove="${index}">Remove</button></td>`;
            body.appendChild(tr);
        });

        const owned = new Set((data.chrdata || []).map((row: any) => row.id));
        $("characterNames").innerHTML = Object.entries(names.characters)
            .filter(([id]) => !owned.has(Number(id)))
            .sort((left, right) => Number(left[0]) - Number(right[0]))
            .map(([id, name]) => `<option value="${escapeHtml(`${name} (${id})`)}"></option>`)
            .join("");
        const held = (data.itemList || [])
            .map((count: number, index: number) => [index + 1, count])
            .filter(([, count]) => count > 0);
        $("itemSummary").innerHTML = held.length
            ? `${held.length} of ${ITEM_SLOTS} slots hold something: ` +
            held.map(([slot, count]) => `${escapeHtml(nameFor("items", slot))} &times;${count}`).join(", ")
            : `Nothing held in any of the ${ITEM_SLOTS} slots.`;
        check();
    }

    function load(text: string, name: string) {
        let parsed;
        try {
            parsed = JSON.parse(text);
            console.log(name, parsed);
        } catch (error: any) {
            $("loaded").textContent = `Not valid JSON: ${error.message}`;
            $("loaded").className = "sev-error";
            return;
        }
        if (!parsed || typeof parsed.accounts !== "object") {
            $("loaded").textContent = "That file has no accounts object — is it a save?";
            $("loaded").className = "sev-error";
            return;
        }
        document_ = parsed;
        const ids = Object.keys(parsed.accounts);
        accountId = parsed.active_account_id && ids.includes(parsed.active_account_id) ? parsed.active_account_id : ids[0];
        $("loaded").textContent = `${name} — ${ids.length} account${ids.length === 1 ? "" : "s"}`;
        $("loaded").className = "sev-ok";
        const accountSelect = $("account");
        accountSelect.textContent = "";
        for (const id of ids) {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = id;
            accountSelect.appendChild(option);
        }
        $("account").value = accountId;
        $("editor").classList.remove("hidden");
        render();
    }

    const loadNames = (text: string, name: string) => {
        try {
            const parsed = JSON.parse(text);
            names = {
                characters: (parsed && parsed.characters) || {},
                items: (parsed && parsed.items) || {},
            };
            const counts = [Object.keys(names.characters).length, Object.keys(names.items).length];
            $("namesLoaded").textContent = `${name} — ${counts[0]} character names, ${counts[1]} item names`;
            $("namesLoaded").className = "sev-ok";
        } catch (error: any) {
            $("namesLoaded").textContent = `Could not read that name file: ${error.message}`;
            $("namesLoaded").className = "sev-error";
            return;
        }
        if (document_) render();
    };

    // Preload
    const jsonContent = preloadedEl.getAttribute('data-json-content');
    const namesContent = preloadedEl.getAttribute('data-names');

    if (namesContent) {
        loadNames(namesContent, 'pre-provided names.json');
    }
    if (jsonContent) {
        load(jsonContent, 'pre-provided bootstrap-state.json');
    }

    // Event Listeners
    $("pick").addEventListener("click", async () => {
        if ((window as any).showOpenFilePicker) {
            try {
                const [handle] = await (window as any).showOpenFilePicker({
                    types: [{ description: "Save", accept: { "application/json": [".json"] } }],
                });
                load(await (await handle.getFile()).text(), handle.name);
                return;
            } catch (error: any) {
                if (error.name === "AbortError") return;
            }
        }
        $("file").click();
    });

    $("file").addEventListener("change", async (event: any) => {
        const file = event.target.files[0];
        if (file) load(await file.text(), file.name);
    });

    $("pickNames").addEventListener("click", () => $("namesFile").click());

    $("namesFile").addEventListener("change", async (event: any) => {
        const file = event.target.files[0];
        if (!file) return;
        loadNames(await file.text(), file.name);
    });

    $("account").addEventListener("change", (event: any) => { accountId = event.target.value; render(); });

    $("roster").addEventListener("input", (event: any) => {
        const input = event.target;
        if (!input.dataset.part) return;
        const row = userdata().chrdata[Number(input.dataset.index)];
        const value = Math.max(0, Number(input.value) || 0);

        if (input.dataset.part === "skillBoost") {
            row.skillBoost = Math.trunc(value);
        } else if (input.dataset.part === "luck") {
            row.luck = Math.trunc(value);
        } else {
            const [level, progression] = decodeLevel(row.jobLevels[0]);
            row.jobLevels[0] = input.dataset.part === "level"
                ? encodeLevel(Math.min(LEVEL_CAP, Math.trunc(value)), progression)
                : encodeLevel(level, Math.trunc(value));
        }
        check();
    });

    function resolveCharacterId(text: string) {
        const trimmed = String(text || "").trim();
        if (!trimmed) return null;
        const parenthesised = trimmed.match(/\((\d+)\)\s*$/);
        if (parenthesised) return Number(parenthesised[1]);
        if (/^\d+$/.test(trimmed)) return Number(trimmed);
        const lowered = trimmed.toLowerCase();
        const found = Object.entries(names.characters).find(([, name]) => String(name).toLowerCase() === lowered);
        return found ? Number(found[0]) : null;
    }

    function newCharacterRow(id: number, level: number) {
        const existing = (userdata().chrdata || []).find((row: any) => row && typeof row === "object");
        const template = existing || { id: 0, buddy: 0, date: 0, flags: 0, jobID: 0, jobLevels: [0, 0, 0], jobSlots: [0, 0, 0], skillBoost: 0, luck: 0 };
        const row: any = {};
        for (const [key, value] of Object.entries(template)) {
            row[key] = Array.isArray(value) ? (value as any[]).map(() => 0) : 0;
        }
        row.id = id;
        if (Array.isArray(row.jobLevels) && row.jobLevels.length) row.jobLevels[0] = encodeLevel(level, 0);
        else row.jobLevels = [encodeLevel(level, 0)];
        return row;
    }

    $("addCharacter").addEventListener("click", () => {
        const note = $("addNote");
        const id = resolveCharacterId($("addId").value);
        const owned = new Set((userdata().chrdata || []).map((row: any) => row.id));
        if (id === null || !Number.isInteger(id) || id <= 0) {
            note.textContent = "Enter a character ID, or a name once a name file is loaded.";
            note.className = "sev-error";
            return;
        }
        if (owned.has(id)) {
            note.textContent = `${nameFor("characters", id)} is already on this account.`;
            note.className = "sev-error";
            return;
        }
        const level = Math.min(LEVEL_CAP, Math.max(1, Math.trunc(Number($("addLevel").value) || 1)));
        userdata().chrdata.push(newCharacterRow(id, level));
        const known = Object.keys(names.characters).length === 0 || String(id) in names.characters;
        note.textContent = known
            ? `Added ${nameFor("characters", id)} at level ${level}.`
            : `Added ${id} at level ${level}. No name file entry for that ID — check it is a real character.`;
        note.className = known ? "sev-ok" : "sev-warning";
        $("addId").value = "";
        render();
    });

    $("roster").addEventListener("click", (event: any) => {
        const index = event.target.dataset.remove;
        if (index === undefined) return;
        const data = userdata();
        const [removed] = data.chrdata.splice(Number(index), 1);
        for (const name of ["teamMembers", "teamMembers_VS"]) {
            if (Array.isArray(data[name])) {
                data[name] = data[name].map((member: number) => (member === removed.id ? 0 : member));
            }
        }
        render();
    });

    for (const field of ["coins", "energy", "freeEnergy"]) {
        $(field).addEventListener("input", (event: any) => {
            const data = userdata();
            data[field] = Math.max(0, Math.trunc(Number(event.target.value) || 0));
            if (data.valuables && typeof data.valuables === "object") {
                for (const name of WALLET) if (name in data.valuables && name in data) data.valuables[name] = data[field];
            }
            check();
        });
    }

    $("username").addEventListener("input", (event: any) => { account().username = event.target.value; });

    for (const field of ["chapter", "sectionNo"]) {
        $(field).addEventListener("input", () => {
            const data = userdata();
            data.progressCode = encodeProgress(
                data.progressCode || 0,
                Math.max(1, Number($("chapter").value) || 1),
                Math.max(1, Number($("sectionNo").value) || 1),
            );
            check();
        });
    }

    $("setItem").addEventListener("click", () => {
        const data = userdata();
        if (!Array.isArray(data.itemList)) return;
        const slot = Math.min(ITEM_SLOTS, Math.max(1, Math.trunc(Number($("itemId").value) || 1)));
        data.itemList[slot - 1] = Math.min(MAX_STACK, Math.max(0, Math.trunc(Number($("itemCount").value) || 0)));
        render();
    });

    const MARK = "__liminal_gate_float__:";

    function markFloats(value: any, key: string, parentKey?: string): any {
        if (Array.isArray(value)) {
            return value.map((item) => markFloats(item, key, parentKey));
        }
        if (value && typeof value === "object") {
            const copy: any = {};
            for (const [name, item] of Object.entries(value)) {
                copy[name] = markFloats(item, name, key);
            }
            return copy;
        }

        const isFloatKey = FLOAT_KEYS.has(key) || (parentKey && FLOAT_KEYS.has(parentKey));

        if (typeof value === "number" && isFloatKey && Number.isInteger(value)) {
            return `${MARK}${value}`;
        }
        return value;
    }

    function serialise(save: any) {
        const text = JSON.stringify(markFloats(save, ""), null, 2);
        return text.replace(new RegExp(`"${MARK}(-?\\d+)"`, "g"), "$1.0") + "\n";
    }

    async function compress(text: string): Promise<Blob> {
        const stream = new ReadableStream({
            start(controller) {
                controller.enqueue(new TextEncoder().encode(text));
                controller.close();
            }
        }).pipeThrough(new CompressionStream('gzip'));
        return await new Response(stream).blob();
    }

    const exportButton = $<HTMLButtonElement>("export");
    exportButton.addEventListener("click", async () => {
        const text = serialise(document_);
        try {
            exportButton.disabled = true;
            $("loaded").textContent = "Saving to server...";
            $("loaded").className = "sev-warning";

            const formData = new FormData();
            formData.append('json', await compress(text), 'save.json.gz');

            const response = await client.post('/save-edited-save', formData);

            if (response.data.success) {
                $("loaded").textContent = response.data.message;
                $("loaded").className = "sev-ok";
            } else {
                throw new Error(response.data.message || 'Unknown error');
            }
        } catch (error: any) {
            const message = error.response?.data?.message || error.message;
            $("loaded").textContent = `Failed to save to server: ${message}`;
            $("loaded").className = "sev-error";
        } finally {
            exportButton.disabled = false;
        }
    });
};
