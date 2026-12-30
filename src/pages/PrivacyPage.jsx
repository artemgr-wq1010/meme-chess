import { ArrowLeft, Database, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/version.js';
import { Button } from '../components/index.js';

export function PrivacyPage() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 py-2">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-main)] pb-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--accent)]">
            <ShieldCheck className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
              Политика конфиденциальности
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {APP_NAME} · Версия {APP_VERSION}
            </p>
          </div>
        </div>

        <Button to="/settings" variant="secondary" size="sm" className="w-full sm:w-auto">
          <ArrowLeft className="h-4 w-4" />
          <span>К настройкам</span>
        </Button>
      </div>

      {/* Sections */}
      <div className="flex flex-col gap-4">
        <article className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <Database className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
            <h2 className="font-display text-base font-bold text-[var(--text-main)]">
              Какие данные хранятся
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            Для работы игры, онлайн-матчей и таблицы лидеров приложение «{APP_NAME}» сохраняет минимальный набор технических данных локально на вашем устройстве (в хранилище браузера / WebView) и на сервере базы данных Supabase:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>выбранный вами никнейм, цвет круга и изображение аватара (если вы загрузили своё фото);</li>
            <li>случайный технический идентификатор профиля (UUID);</li>
            <li>игровую статистику (рейтинг Elo, количество побед, поражений, ничьих, бриллиантовых ходов и историю онлайн-партий);</li>
            <li>локальные настройки интерфейса, темы доски, звука и прогресс решения задач.</li>
          </ul>
        </article>

        <article className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
            <h2 className="font-display text-base font-bold text-[var(--text-main)]">
              Чего приложение не собирает
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            Приложение не требует регистрации и не собирает персональные данные: мы не запрашиваем адрес электронной почты, номер телефона, настоящее имя, геолокацию или список контактов. Изображение для аватара сжимается локально на устройстве только при вашем явном выборе.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Игровые данные используются исключительно для проведения онлайн-партий и отображения таблицы лидеров и не передаются третьим лицам и рекламным сетям.
          </p>
        </article>

        <article className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <Trash2 className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
            <h2 className="font-display text-base font-bold text-[var(--text-main)]">
              Управление данными
            </h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            Вы можете в любой момент изменить свой никнейм, цвет или удалить загруженный аватар, а также сбросить локальные настройки и прогресс задач на странице настроек. Удаление данных приложения в системе Android полностью очищает локальный профиль на устройстве.
          </p>
        </article>
      </div>
    </section>
  );
}
