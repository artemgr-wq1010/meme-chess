import { Swords, Trophy } from 'lucide-react';
import { Button } from '../components/index.js';

export function LeaderboardPage() {
  return (
    <section className="flex flex-1 flex-col gap-6 py-2">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2c2c35] pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono text-xs font-semibold tracking-widest text-[#26c2a3] uppercase">
            Рейтинг
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Таблица лидеров
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#9ca3af]">
            Рейтинговые очки и статистика сыгранных партий появятся после подключения онлайн-матчей.
          </p>
        </div>

        <Button to="/play" variant="primary" size="md" className="w-full sm:w-auto">
          <Swords className="h-4 w-4" />
          Играть
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#2c2c35] bg-[#1e1e24]">
        <div className="grid grid-cols-[56px_1fr_96px_80px] border-b border-[#2c2c35] bg-[#121215] px-4 py-3 font-mono text-xs font-semibold text-[#6b7280] uppercase sm:px-6">
          <span>#</span>
          <span>Игрок</span>
          <span className="text-right">Рейтинг</span>
          <span className="text-right">Партии</span>
        </div>

        <div className="flex flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#26c2a3]/12 text-[#26c2a3]">
            <Trophy className="h-6 w-6" />
          </span>
          <p className="mt-4 text-sm font-semibold text-white">
            Рейтинговая таблица пока пуста
          </p>
          <p className="mt-1 text-xs text-[#9ca3af]">
            Здесь появятся лучшие стратеги после запуска онлайн-сезона.
          </p>
        </div>
      </div>
    </section>
  );
}
