import { LegalDocumentLayout } from '@/components/editorial/LegalDocumentLayout';

const PersonalDataConsent = () => (
  <LegalDocumentLayout navTag="ПДН" title="Согласие на обработку персональных данных">
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        1. Субъект персональных данных
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Заполняя форму регистрации на сайте сервиса Smart Space («Умный склад»), вы подтверждаёте, что
        действуете добровольно и осознанно в отношении предоставляемых персональных данных (в том числе
        логина и иных данных, необходимых для создания учётной записи).
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        2. Цели обработки
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Персональные данные обрабатываются в целях: регистрации и идентификации пользователя,
        предоставления доступа к функционалу склада, исполнения пользовательского соглашения,
        обеспечения безопасности и связи по вопросам использования сервиса.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        3. Действия с данными
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Совершаются сбор, запись, систематизация, хранение, уточнение, использование, передача (в том
        числе внутри инфраструктуры оператора) и иные действия, необходимые для работы сервиса, в объёме
        и на условиях, предусмотренных Федеральным законом № 152-ФЗ «О персональных данных».
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        4. Отзыв согласия
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Вы вправе отозвать согласие, направив обращение оператору. Отзыв может повлечь невозможность
        дальнейшего использования сервиса, если обработка данных необходима для предоставления доступа.
      </p>
    </section>
  </LegalDocumentLayout>
);

export default PersonalDataConsent;
