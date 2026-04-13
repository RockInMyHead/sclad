import { LegalDocumentLayout } from '@/components/editorial/LegalDocumentLayout';

const PrivacyPolicy = () => (
  <LegalDocumentLayout navTag="ПРИВАТНОСТЬ" title="Политика конфиденциальности">
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        1. Назначение документа
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Настоящая политика описывает порядок обработки персональных данных пользователей сервиса Smart
        Space («Умный склад») в соответствии с Федеральным законом № 152-ФЗ «О персональных данных» и
        иными нормами РФ.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        2. Какие данные обрабатываются
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Могут обрабатываться: идентификатор учётной записи (логин), технические данные сессии, сведения,
        необходимые для работы склада и синхронизации с сервером, а также иная информация,
        предоставленная пользователем при использовании сервиса.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        3. Цели и правовые основания
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Обработка осуществляется для исполнения соглашения с пользователем, согласия субъекта данных,
        а также для соблюдения требований закона. Хранение и защита данных организуются с применением
        организационных и технических мер.
      </p>
    </section>
    <section>
      <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
        4. Права субъекта данных
      </h2>
      <p className="mt-3 text-[#B6A596]">
        Вы вправе запросить уточнение данных, сведения об обработке, блокирование или уничтожение в
        случаях, предусмотренных законом, а также отозвать согласие на обработку, если обработка на нём
        основана.
      </p>
    </section>
  </LegalDocumentLayout>
);

export default PrivacyPolicy;
