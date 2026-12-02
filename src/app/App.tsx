import { Download, Languages } from "lucide-react";
import { useEffect, useReducer, useState, type Dispatch } from "react";
import { Controls } from "../components/Controls";
import { ExportDialog } from "../components/ExportDialog";
import { Icon } from "../components/Icon";
import { HandwritingDialog } from "../components/handwriting/HandwritingDialog";
import { Preview } from "../components/Preview";
import { TextInput } from "../components/TextInput";
import { UI_LANGUAGES, useI18n, type UiLanguage } from "../i18n/context";
import { I18nProvider } from "../i18n/I18nProvider";
import {
  loadInitialState,
  reducer,
  saveState,
  type Action,
  type AppState,
} from "./state";
import { useDocumentLayout } from "./useDocumentLayout";

const REPO_URL = "https://github.com/mohamad-mhajna/qalam";

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);
  useEffect(() => saveState(state), [state]);

  return (
    <I18nProvider lang={state.uiLang}>
      <Workspace state={state} dispatch={dispatch} />
    </I18nProvider>
  );
}

function Workspace({
  state,
  dispatch,
}: {
  state: AppState;
  dispatch: Dispatch<Action>;
}) {
  const { t } = useI18n();
  const { layout, settings: effectiveSettings } = useDocumentLayout(
    state.text,
    state.settings,
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [handwritingOpen, setHandwritingOpen] = useState(false);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <div>
            <h1>{t("appName")}</h1>
            <p>{t("tagline")}</p>
          </div>
        </div>
        <div className="topbar-actions">
          <div className="lang-select">
            <Icon as={Languages} />
            <select
              aria-label={t("uiLanguage")}
              value={state.uiLang}
              onChange={(e) =>
                dispatch({
                  type: "setUiLang",
                  lang: e.target.value as UiLanguage,
                })
              }
            >
              {UI_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() => setExportOpen(true)}
            disabled={!layout}
          >
            <Icon as={Download} />
            {t("export")}
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="editor">
          <TextInput
            text={state.text}
            edited={state.textEdited}
            onChange={(text) => dispatch({ type: "setText", text })}
          />
          <Controls
            settings={state.settings}
            dispatch={dispatch}
            onOpenHandwriting={() => setHandwritingOpen(true)}
          />
        </aside>
        <section className="preview" aria-label={t("preview")}>
          <Preview layout={layout} settings={effectiveSettings} />
        </section>
      </main>

      <footer className="footer">
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          {t("footer")}
        </a>
      </footer>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        layout={layout}
        settings={effectiveSettings}
      />

      <HandwritingDialog
        open={handwritingOpen}
        onClose={() => setHandwritingOpen(false)}
        onUse={(set) => {
          const scripts =
            set.scripts.length > 0 ? set.scripts : set.partialScripts;
          for (const script of scripts)
            dispatch({ type: "setFont", script, fontId: set.fontId });
        }}
      />
    </div>
  );
}

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--paper)" />
      <path
        d="M14 44c6-2 10-14 16-14s4 12 10 12 8-18 12-22"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M12 52h40" stroke="var(--rule)" strokeWidth="2" />
    </svg>
  );
}
