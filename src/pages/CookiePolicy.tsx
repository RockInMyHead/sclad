import { LegalDocumentLayout } from '@/components/editorial/LegalDocumentLayout';

const CookiePolicy = () => (
  <LegalDocumentLayout navTag="COOKIES" title="Политика cookie">
    <section>
      <h2 className="text-base font-bold uppercase tracking-[0.08em] text-slate-950">
        1. Общие положения
      </h2>
      <p className="mt-3 text-slate-600">
        Сервис Smart Space / «Умный склад» использует технологии хранения данных в браузере
        (cookie и localStorage), чтобы обеспечить вход в систему, сохранение состояния склада и
        удобство работы с приложением.
      </p>
    </section>
    <section>
      <h2 className="text-base font-bold uppercase tracking-[0.08em] text-slate-950">
        2. Что мы сохраняем
      </h2>
      <ul className="mt-3 list-inside list-disc space-y-2 text-slate-600">
        <li>
          <span className="font-semibold text-slate-900">Токен авторизации</span> — для
          распознавания сессии после входа.
        </li>
        <li>
          <span className="font-semibold text-slate-900">Настройки и данные приложения</span> —
          в том числе состояние сцены склада при синхронизации с сервером.
        </li>
        <li>
          <span className="font-semibold text-slate-900">Выбор по cookie-баннеру</span> — факт
          принятия или отказа от необязательных категорий.
        </li>
      </ul>
    </section>
    <section>
      <h2 className="text-base font-bold uppercase tracking-[0.08em] text-slate-950">
        3. Согласие и отказ
      </h2>
      <p className="mt-3 text-slate-600">
        Кнопка «Принять» фиксирует согласие на использование описанных механизмов. Базовые функции,
        без которых сервис не может работать, могут требовать технического хранения.
      </p>
    </section>
    <section>
      <h2 className="text-base font-bold uppercase tracking-[0.08em] text-slate-950">
        4. Как изменить решение
      </h2>
      <p className="mt-3 text-slate-600">
        Вы можете очистить данные сайта в настройках браузера или удалить сохранённые ключи вручную.
      </p>
    </section>
  </LegalDocumentLayout>
);

export default CookiePolicy;
