import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useAuthStore } from '@/store/authStore';
import { Bot, Send, X } from 'lucide-react';
import { toast } from 'sonner';

type ChatMsg = { role: 'user' | 'assistant'; content: string };

const BG = '#181818';

const inputClass =
  'w-full min-h-[72px] rounded-[4px] border border-[#66473B] bg-transparent px-4 py-3 text-sm font-normal text-[#EBDCC4] outline-none placeholder:text-[#66473B] focus-visible:border-[#DC9F85] focus-visible:ring-1 focus-visible:ring-[#DC9F85]';

export const AiChatModal = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) => {
  const token = useAuthStore((s) => s.token);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Я ИИ‑директор склада. Спросите: где находится товар, сколько штук, нагрузка на ярус/стеллаж.',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);

  const canSend = useMemo(() => !!token && !loading && draft.trim().length > 0, [token, loading, draft]);

  const send = async () => {
    if (!token) {
      toast.error('Нужна сессия');
      return;
    }
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    const next = [...messages, { role: 'user', content: text } as const];
    setMessages(next);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Ошибка ИИ');
      setMessages([...next, { role: 'assistant', content: data.reply || '(пустой ответ)' }]);
    } catch (e) {
      toast.error(String(e instanceof Error ? e.message : 'Ошибка ИИ'));
      setMessages(next);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          'max-h-[90vh] overflow-y-auto border border-[#66473B] bg-[#181818] p-6 pt-12 text-[#EBDCC4] shadow-none sm:max-w-2xl sm:rounded-[4px] ' +
          '[&>button.absolute]:text-[#B6A596] [&>button.absolute]:opacity-90 [&>button.absolute]:transition-colors ' +
          '[&>button.absolute]:hover:bg-[#35211A] [&>button.absolute]:hover:text-[#EBDCC4]'
        }
      >
        <div className="mb-1 flex items-center gap-3">
          <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
          <span className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
            ИИ
          </span>
        </div>

        <DialogHeader className="space-y-3 border-b border-[#35211A] pb-5 text-left">
          <DialogTitle className="font-['Clash_Grotesk'] text-xl font-bold uppercase leading-tight tracking-tight text-[#EBDCC4] md:text-2xl">
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#66473B] bg-[#141414]">
                <Bot className="h-5 w-5 text-[#DC9F85]" strokeWidth={1.75} />
              </span>
              ИИ‑директор склада
            </span>
          </DialogTitle>
          <DialogDescription className="font-['General_Sans'] text-sm font-light leading-relaxed text-[#B6A596]">
            ИИ видит состояние склада из БД: товары, местоположение, количества, нагрузку (по весам).
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[52vh] space-y-2 overflow-y-auto rounded-[4px] border border-[#66473B] bg-[#141414] p-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={
                m.role === 'user'
                  ? 'ml-auto w-fit max-w-[92%] rounded-[4px] border border-[#66473B] bg-[#35211A] px-3 py-2.5 text-sm text-[#EBDCC4]'
                  : 'mr-auto w-fit max-w-[92%] rounded-[4px] border border-[#66473B] border-l-[3px] border-l-[#DC9F85] bg-[#181818] px-3 py-2.5 text-sm text-[#B6A596]'
              }
            >
              <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
            </div>
          ))}
          {loading && (
            <div className="mr-auto w-fit max-w-[92%] rounded-[4px] border border-[#66473B] border-l-[3px] border-l-[#DC9F85] bg-[#181818] px-3 py-2.5 text-sm text-[#B6A596]">
              <span className="inline-block animate-pulse">Думаю…</span>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-1">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Например: Где находится «Гайка М12»? Сколько штук? Какая нагрузка на ярус 2 у стеллажа 1?"
            className={inputClass}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void send();
            }}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A]">
              Отправка: Ctrl / ⌘ + Enter
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-[#66473B] bg-transparent px-4 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.15em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4]"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} />
                Закрыть
              </button>
              <button
                type="button"
                disabled={!canSend}
                onClick={() => void send()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border-0 px-5 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.18em] transition-opacity disabled:opacity-40"
                style={{ backgroundColor: '#DC9F85', color: BG }}
              >
                <Send className="h-4 w-4 shrink-0" strokeWidth={2} />
                Отправить
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
