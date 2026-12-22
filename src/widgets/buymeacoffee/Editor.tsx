import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  EditorField,
  EditorInput,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import {
  fetchBuyMeACoffeeData,
  isBuyMeACoffeeInput,
} from './fetchBuyMeACoffeeData';
import type { BuyMeACoffeeWidgetData } from './types';

export function BuyMeACoffeeEditor({
  data,
  onChange,
}: WidgetEditorProps<BuyMeACoffeeWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);

  const lastSyncedRef = useRef(data.url.trim());
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current || !isBuyMeACoffeeInput(clean)) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchBuyMeACoffeeData(clean);
        if (cancelled || !result) return;
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...dataRef.current,
          ...result,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [urlInput]);

  return (
    <div className="space-y-3">
      <EditorField label={isZh ? 'Buy Me a Coffee 链接' : 'Buy Me a Coffee URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://buymeacoffee.com/..."
            onChange={(e) => setUrlInput(e.target.value)}
            className="pr-9"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>
    </div>
  );
}
