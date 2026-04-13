import { LegalDocumentLayout } from '@/components/editorial/LegalDocumentLayout';

const UserAgreement = () => (
  <LegalDocumentLayout navTag="ОФЕРТА" title="Пользовательское соглашение">
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        1. Общие положения
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Настоящее соглашение регулирует отношения между оператором сервиса Smart Space («Умный склад») и
        пользователем, зарегистрировавшим учётную запись. Регистрация означает полное и безоговорочное
        принятие условий настоящего соглашения.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        2. Предмет
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Оператор предоставляет пользователю право использования программного функционала для
        визуализации и учёта складских операций в объёме, доступном по тарифу и настройкам сервера.
        Услуга оказывается «как есть»; оператор вправе изменять функционал с уведомлением или без него в
        разумных пределах.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        3. Обязанности пользователя
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Пользователь обязуется не передавать учётные данные третьим лицам, не использовать сервис
        способом, создающим угрозу безопасности или нарушающим законодательство РФ, и самостоятельно
        обеспечивать конфиденциальность пароля.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        4. Ограничение ответственности
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Оператор не отвечает за косвенные убытки и упущенную выгоду. Ответственность ограничивается в
        пределах, допускаемых применимым правом.
      </p>
    </section>
  </LegalDocumentLayout>
);

export default UserAgreement;
