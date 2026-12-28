import { MotionSettings } from '../../experience/MotionProvider';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Languages, X } from 'lucide-react';
import { useAuth } from '../../app/providers/auth';
import i18n, { languages, type Language } from './i18n';

const storageKey = 'nhatlee-display-v1';
const defaults = { language: 'vi' as Language, large: false, contrast: false, reduced: false };
type Options = typeof defaults;
function readOptions(): Options {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    return {
      language: Object.hasOwn(languages, saved.language) ? saved.language : 'vi',
      large: saved.large === true,
      contrast: saved.contrast === true,
      reduced: saved.reduced === true,
    };
  } catch {
    return defaults;
  }
}

const Context = createContext<{ options: Options; update: (value: Options) => void } | null>(null);

export function DisplayProvider({ children }: PropsWithChildren) {
  const [options, update] = useState(readOptions);
  const { user } = useAuth();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = options.language;
    root.dataset.largeText = String(options.large);
    root.dataset.contrast = String(options.contrast);
    root.dataset.reducedMotion = String(options.reduced || !!user?.reducedMotion);
    if (i18n.language !== options.language) void i18n.changeLanguage(options.language);
    try {
      localStorage.setItem(storageKey, JSON.stringify(options));
    } catch {
      // The active tab can still use the selected display options.
    }
  }, [options, user?.reducedMotion]);
  return <Context.Provider value={{ options, update }}>{children}</Context.Provider>;
}

export function DisplayOptions() {
  const { t, i18n: translator } = useTranslation();
  const { options, update } = useContext(Context)!;
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = t('Ngôn ngữ và hiển thị');
  return (
    <>
      <button
        type="button"
        className="display-trigger"
        lang={translator.language}
        aria-haspopup="dialog"
        aria-label={title}
        title={title}
        onClick={() => dialog.current?.showModal()}
      >
        <Languages size={20} aria-hidden="true" />
        <span aria-hidden="true">{options.language.toUpperCase()}</span>
      </button>
      <dialog
        ref={dialog}
        lang={translator.language}
        className="display-dialog"
        aria-labelledby="display-title"
      >
        <div className="display-row">
          <h2 id="display-title">{title}</h2>
          <button
            className="display-trigger"
            type="button"
            aria-label={t('Đóng')}
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <label>
          {t('Ngôn ngữ điều hướng')}
          <select
            value={options.language}
            onChange={(e) => update({ ...options, language: e.target.value as Language })}
          >
            {Object.entries(languages).map(([code, name]) => (
              <option key={code} lang={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">{t('Nội dung và biểu mẫu vẫn dùng tiếng Việt.')}</p>
        {(
          [
            ['large', 'Chữ lớn'],
            ['contrast', 'Tương phản cao'],
            ['reduced', 'Giảm chuyển động'],
          ] as const
        ).map(([key, label]) => (
          <label className="display-row" key={key}>
            {t(label)}
            <input
              type="checkbox"
              checked={options[key] || (key === 'reduced' && !!user?.reducedMotion)}
              disabled={key === 'reduced' && !!user?.reducedMotion}
              onChange={(e) => update({ ...options, [key]: e.target.checked })}
            />
          </label>
        ))}
        {user?.reducedMotion && <p className="muted">{t('Tài khoản đã bật giảm chuyển động.')}</p>}
        <div className="display-actions">
          <button type="button" className="button outline" onClick={() => update(defaults)}>
            {t('Mặc định')}
          </button>
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            {t('Xong')}
          </button>
        </div>
        <MotionSettings />
      </dialog>
    </>
  );
}
