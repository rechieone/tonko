/* «Хочу как на фото». Текстовые вопросы обрабатываются только в браузере. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const chat = el('tonkoChat'), launcher = el('chatLauncher'), thread = el('chatThread');
  const log = el('chatLog'), progress = el('chatProgress'), input = el('chatMessage');
  const file = el('chatFile'), preview = el('chatPreview'), consent = el('chatConsent');
  const mode = document.documentElement.dataset.photoMode;
  const local = mode === 'local';
  const photoServices = [Object.values(effects),['mani','manigel','nails'],['pedi','pedigel','mini']];
  // В v1 даже локальное открытие страницы могло возвращать демоответ.
  const storageKey = 'tonko.chat.v2.' + mode;
  const footer = document.querySelector('.footer');
  const phone = footer.querySelector('a[href^="tel:"]');
  const contacts = Array.from(footer.querySelectorAll('p.footer__contact'), node => node.textContent);
  const effectOf = id => Object.keys(effects).find(key => effects[key] === id);
  const isService = id => typeof id === 'string' && Object.hasOwn(byId, id);
  const isEffect = key => typeof key === 'string' && Object.hasOwn(effects, key);
  const note = g => g === 0 ? 'Мастер уточнит объём и изгиб перед процедурой.'
    : g > 0 ? 'Мастер уточнит форму и дизайн перед процедурой.'
    : 'Мастер уточнит объём, форму или дизайн перед процедурой.';
  const cost = s => 'от ' + money(s.price) + ' · ' + s.time;
  const title = s => s.id === effects.natural ? effectDetails.natural.name + ' / ' + s.name : s.name;
  let history = [], job = null, photo = null, previewURL = null;

  el('chatMode').textContent = local ? 'ИИ на вашем устройстве' :
    mode === 'live' ? 'Предварительный подбор с ИИ' : 'Подбор по фото · демо';
  el('chatAnalyze').textContent = local ? 'Подобрать услугу' : 'Отправить фото';
  el('chatDestination').textContent = {
    local: location.protocol === 'file:' ? 'Фото останется на устройстве. Модель откроется из папки сайта.' :
      'Фото останется на устройстве. При первом подборе браузер загрузит модель с сайта (около 30 МБ).',
    demo: 'Демо. Сайт примет уменьшенное фото и покажет пример ответа без передачи в ИИ.',
    live: 'Для подбора эффекта сайт отправит уменьшенное фото в OpenAI. Оставьте в кадре только глаза.'
  }[mode];

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text) n.textContent = text;
    return n;
  }
  function action(label, kind, value = '', style = '') {
    const b = node('button', 'chat__action ' + style, label);
    b.type = 'button';
    b.dataset.action = kind;
    b.dataset.value = value;
    return b;
  }
  const primary = (label, kind, value) => action(label, kind, value, 'chat__action--primary');
  function link(label, href, external = false) {
    const a = node('a', 'chat__action chat__action--link', label + (external ? ' ↗' : ' →'));
    a.href = href;
    if (external) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }
  function booking(id) {
    if (!id) return primary('Записаться', 'book');
    const name = byId[id].name.replace(/^Классика/, 'Классику');
    const label = effectOf(id) ? 'Записаться на ' + name[0].toLowerCase() + name.slice(1) : 'Записаться';
    return primary(label, 'book', id);
  }
  // Описываем работу в каталоге. По фотографии нельзя подтвердить материал или объём обработки.
  function nailExample(sample,id) {
    if (id==='nails') return 'Самый похожий пример у нас — длинный миндаль с перламутровой втиркой. Мастер оценит, нужно ли наращивание.';
    if (id==='mani') return 'Ближе всего к коротким ногтям без цвета. Можно оставить натуральную длину и обработать кутикулу.';
    if (id==='pedi') return 'Ближе всего к естественному виду без цвета. Если хочется добавить покрытие, выберите другой вариант.';
    if (id==='pedigel') return sample==='ekaterina-pearl' ? 'В похожей работе использована перламутровая втирка. Стоимость дизайна мастер уточнит отдельно.' :
      'Для похожего вида подойдёт педикюр с покрытием. Если нужна только обработка пальцев и цвет, выберите мини-педикюр.';
    if (id!=='manigel') return '';
    const examples = {
      'milena-art':'овальные ногти с градиентом и точечным рисунком',
      'ekaterina-chrome':'короткие ногти с зеркальной втиркой',
      demo1_5:'тонкий френч', demo1_7:'нюдовый френч', demo1_8:'нюд с рисунком',
      demo1_9:'перламутровое покрытие', demo1_10:'тонкие линии на нюдовой основе', demo1_11:'дизайн с маленькими акцентами'
    };
    if (Object.hasOwn(examples,sample)) return 'В похожей работе — ' +examples[sample]+ '. Ниже цена базового покрытия. Дизайн мастер оценит отдельно.';
    return 'Для похожего вида подойдёт маникюр с однотонным покрытием. Форму и оттенок можно выбрать вместе с мастером.';
  }
  function menu() {
    return [
      primary(local ? 'Подобрать услугу по фото' : 'Подобрать эффект по фото', 'upload'),
      action('Цены', 'prices'), action('Мастера', 'team'),
      action('Акции', 'offers'), action('Как добраться', 'address'),
      action('Записаться', 'book', '', 'chat__action--wide')
    ];
  }
  const serviceButton = s => action(title(s) + ' · ' + cost(s), 'service', s.id);
  function support() {
    return [link('Позвонить', phone.href), ...['WhatsApp','Telegram'].map(network =>
      link('Написать в ' + network, footer.querySelector('[aria-label="' + network + '"]').href, true)), booking()];
  }
  function gallery(id) {
    const row = node('div', 'chat__gallery');
    const group = byId[id].g;
    const indexes = group === 0 ? lashExamples.flatMap((service, i) => service === id ? [i + 3] : [])
      : ['mani','pedi'].includes(id) ? [0,1,2] : [3,6,8];
    for (const idx of indexes) {
      const item = node('span', 'chat__sample');
      item.style.backgroundImage = 'url("photos/demo' + group + '.webp")';
      item.style.backgroundPosition = (idx % 3 * 49 + 1) + '% ' + (Math.floor(idx / 3) * 33 + .5) + '%';
      row.append(item);
    }
    if (indexes.length < 3) row.append(node('span','chat__example chat__example--' + effectOf(id)));
    for (const [i, item] of Array.from(row.children).entries()) {
      item.setAttribute('role','img');
      item.setAttribute('aria-label', title(byId[id]) + ', пример ' + (i + 1));
    }
    return row;
  }
  // В истории хранится только код работы. Показываем исключительно изображения из каталога.
  function reference(sample) {
    if (typeof sample !== 'string') return null;
    const item = node('span','chat__reference');
    const cell = /^demo([0-2])_([0-9]|1[01])$/.exec(sample);
    const quadrant = /^lash-effects_([0-3])$/.exec(sample);
    if (cell) {
      const idx=Number(cell[2]);
      item.classList.add('chat__sample');
      item.style.backgroundImage='url("photos/demo'+cell[1]+'.webp")';
      item.style.backgroundPosition=(idx%3*49+1)+'% '+(Math.floor(idx/3)*33+.5)+'%';
    } else if (quadrant) {
      item.classList.add('chat__example','chat__example--'+Object.keys(effects)[+quadrant[1]]);
    } else if (['alina-lashes','darya-lashes','milena-art','ekaterina-chrome','milena-extensions','ekaterina-pearl','ekaterina-pedicure'].includes(sample)) {
      item.style.background='center / cover url("photos/'+sample+'.webp")';
    } else return null;
    item.setAttribute('role','img');
    item.setAttribute('aria-label','Похожий пример из каталога');
    return item;
  }

  // Перерисовываем ответы по кодам, чтобы после обновления прайса в истории не было старых цен.
  function render({question, kind, value, demo, sample}) {
    const turn = node('div', 'chat__turn');
    if (question) turn.append(node('p', 'chat__question', question));
    const bubble = node('div', 'chat__bubble'), actions = node('div', 'chat__actions');
    const heading = text => bubble.append(node('strong', 'chat__heading', text));
    const say = text => bubble.append(node('p', '', text));
    const clarify = g => bubble.append(node('p', 'chat__note', note(g)));
    const buttons = (...items) => actions.append(...items);
    const item = isService(value) ? byId[value] : null;
    const group = ['0','1','2'].includes(value) ? Number(value) : null;
    const effect = item && effectOf(item.id);
    switch (kind) {
      case 'welcome':
        say(local ? 'Здравствуйте! Я помощник студии «Тонко». Прикрепите фото ресниц, маникюра или педикюра. Найду похожую работу и подскажу услугу, цену и время визита.' :
          'Здравствуйте! Я помощник студии «Тонко». Пришлите фото ресниц, чтобы подобрать эффект, узнать цену и время визита.');
        actions.classList.add('chat__menu');
        buttons(...menu());
        break;
      case 'upload':
        heading(local ? 'Что хотите повторить?' : 'Фото ресниц');
        say(local ? 'Выберите крупный план глаз, ногтей на руках или ногах. Лучше всего подойдёт один снимок при дневном свете, без коллажа и фильтров.' :
          'Снимите глаза крупным планом при дневном свете, без сильных фильтров.');
        say('Подойдёт JPG, PNG или WebP до 10 МБ.');
        if (local) say('Сравню снимок с примерами студии прямо в браузере. Фото останется у вас.');
        if (mode === 'demo') say('В демо покажу, как выглядит ответ. Само фото не анализируется.');
        buttons(primary('Выбрать фото', 'attach'), local ? action('Выбрать услугу вручную','prices') : action('Выбрать эффект вручную', 'effects'));
        break;
      case 'effects':
        heading('Какой эффект вам нравится?');
        say('Выберите вариант, чтобы узнать подробности и посмотреть примеры.');
        buttons(...Object.values(effects).map(id => serviceButton(byId[id])), action('Спросить администратора', 'contact'));
        break;
      case 'localPhoto':
      case 'photo':
      case 'service': {
        if (!item) return;
        if (kind === 'photo') {
          bubble.append(node('span','chat__badge', demo ? 'Демо · пример без распознавания' : 'Предварительно по фото'));
        }
        if (kind === 'localPhoto') {
          const ref=reference(sample);
          if (ref) bubble.append(ref);
          bubble.append(node('span','chat__badge','Похожая работа в каталоге'));
        }
        heading(title(item));
        if (kind === 'localPhoto' && item.g !== 0) {
          const detail = nailExample(sample,item.id);
          say(detail || item.desc);
        } else say(effect ? effectDetails[effect].feature : item.desc);
        bubble.append(node('p','chat__price',cost(item)));
        say('Мастера студии · ' + Array.from(item.staff, i => people[i]).join(', '));
        clarify(item.g);
        buttons(booking(item.id));
        if (kind === 'localPhoto' || effect) {
          buttons(item.id==='nails' ? link('Посмотреть работы','raboty.html') : action('Посмотреть похожие работы','gallery',item.id),
            effect ? action('Другой вариант','effects') : action('Другой вариант','variants',String(item.g)));
        }
        else buttons(link('Посмотреть работы','raboty.html'),link('Подробнее о цене','ceny.html'));
        break;
      }
      case 'gallery':
        if (!item || (!effect && !['mani','manigel','pedi','pedigel'].includes(item.id))) return;
        heading(title(item));
        bubble.append(gallery(item.id));
        say('Примеры для макета, созданные с помощью ИИ.');
        clarify(item.g);
        buttons(booking(item.id),link('Все работы','raboty.html'),effect ? action('Другой вариант','effects') : action('Другой вариант','variants',String(item.g)));
        break;
      case 'clarify':
      case 'variants':
        if (group === null) return;
        heading(groups[group]);
        if (kind === 'clarify') say('Вижу направление, но по этому фото сложно выбрать одну услугу.');
        say(['Какой эффект хотите получить?', 'Нужно покрытие, наращивание или только обработка ногтей?',
          'Хотите обработать стопы полностью или только пальцы? Для пальцев с покрытием подойдёт мини-педикюр.'][group]);
        buttons(...photoServices[group].map(id=>serviceButton(byId[id])),
          action('Выбрать другое фото','attach'),action('Спросить администратора','contact'));
        break;
      case 'quality':
      case 'unknown':
        if (local) {
          say(kind === 'quality' ? 'На снимке мало деталей. Попробуйте более чёткое фото при дневном свете.' :
            'Не нашла достаточно похожей работы. Попробуйте другой крупный план ресниц или ногтей.');
          buttons(primary('Выбрать другое фото','attach'),action('Выбрать услугу вручную','prices'),action('Консультация','contact'),booking());
          break;
        }
        say('Не удалось точно определить эффект. Мастер подберёт вариант на консультации.');
        say('Попробуйте другое фото ресниц крупным планом при дневном свете.');
        clarify(0);
        buttons(primary('Выбрать другое фото','attach'), action('Другой вариант','effects'), action('Консультация','contact'),booking());
        break;
      case 'prices':
        heading('Цены и время');
        say('Выберите направление, чтобы посмотреть все услуги.');
        clarify();
        buttons(...[effects.natural,'mani','pedi'].map((id,g) => action(groups[g] + ' · ' + cost(byId[id]),'group',String(g))),
          link('Подробнее о цене','ceny.html'));
        break;
      case 'group':
        if (group === null) return;
        heading(groups[group]);
        say('Выберите услугу, чтобы узнать, что в неё входит и кто её выполняет.');
        clarify(group);
        buttons(...catalog.filter(s => s.g === group).map(serviceButton), link('Весь прайс','ceny.html'));
        break;
      case 'team': {
        heading(item ? title(item) : 'Мастера студии');
        const staff = item ? item.staff : catalog.filter(s => group === null || s.g === group).map(s => s.staff).join('');
        people.forEach((name, i) => {
          if (staff.includes(String(i))) {
            const line = node('p');
            line.append(node('b','',name + ' · стаж ' + masterExperience[i]), node('br'), masterSpecs[i]);
            bubble.append(line);
          }
        });
        buttons(link('О мастерах','mastera.html'),booking(item?.id));
        break;
      }
      case 'offers':
        heading('Акции и сертификаты');
        for (const offer of offers.filter(o => offerActive(o.until))) {
          const line = node('p');
          line.append(node('b','',offer.title + '. '),offer.text);
          bubble.append(line);
        }
        say('Скидки не суммируются. Сертификаты · ' + giftOptions.join(', ') + '.');
        buttons(link('Условия и сертификаты','akcii.html'),booking());
        break;
      case 'address':
        heading('Как нас найти');
        contacts.forEach(say);
        say(phone.textContent);
        buttons(link('Карта и вход в студию','kontakty.html'),link('Позвонить',phone.href),booking());
        break;
      case 'prepare':
        heading('Перед визитом');
        if (group === null || !group) say(groups[0] + '. ' + preparation[0]);
        if (group === null || group) say(groups.slice(1).join(' и ').toLowerCase().replace(/^./, c => c.toUpperCase()) + '. ' + preparation[1]);
        buttons(booking(),link('Контакты','kontakty.html'));
        break;
      case 'works':
        say('В портфолио можно увеличить фото и сравнить результат до и после.');
        buttons(link('Посмотреть работы','raboty.html'),action('Сравнить эффекты ресниц','effects'));
        break;
      case 'nailPhoto':
        say('Пока по фото можно подобрать только эффект ресниц. С ногтями поможет мастер. Можно выбрать услугу по описанию.');
        buttons(...[1,2].map(g=>action(groups[g],'group',String(g))),action('Спросить администратора','contact'));
        break;
      case 'badFile':
        say('Не получилось открыть фото. Выберите JPG, PNG или WebP до 10 МБ.');
        buttons(primary('Выбрать другое фото','attach'),local ? action('Выбрать услугу вручную','prices') : action('Выбрать эффект вручную','effects'));
        break;
      case 'error':
      case 'limit':
        if (local) {
          say('Не получилось запустить анализ на устройстве. Попробуйте ещё раз в обновлённом браузере или выберите услугу вручную.');
          buttons(action('Попробовать ещё раз','attach'),action('Выбрать услугу вручную','prices'),link('Позвонить',phone.href));
          break;
        }
        say(kind === 'limit' ? 'Слишком много попыток. Подождите минуту и попробуйте снова.' :
          'Не получилось распознать фото. Попробуйте ещё раз или позвоните нам по номеру ' + phone.textContent + '.');
        buttons(action('Попробовать ещё раз','attach'),link('Позвонить',phone.href),action('Выбрать эффект вручную','effects'));
        break;
      case 'book':
        say('Перейдите к записи. Администратор согласует дату и время. Сейчас на сайте учебная форма без отправки заявки.');
        buttons(booking(item?.id));
        break;
      case 'medical':
        say('С вопросами о здоровье и противопоказаниях обратитесь к врачу. Администратор поможет с вопросами о визите.');
        buttons(...support().slice(0,3));
        break;
      case 'contact':
        say('Администратор поможет с выбором и уточнит детали визита.');
        buttons(...support());
        break;
      default:
        say('Не хочу ввести в заблуждение — администратор подскажет точнее.');
        buttons(...support());
    }
    turn.append(bubble, actions);
    if (!bubble.querySelector('.chat__note')) turn.append(node('p','chat__reminder',note()));
    log.append(turn);
  }

  function reveal() {
    const target = !preview.hidden ? preview : !progress.hidden ? progress : log.lastElementChild;
    if (chat.open && target) {
      const extra = Math.max(0, target.offsetHeight + 24 - thread.clientHeight);
      thread.scrollTop = thread.scrollHeight - thread.clientHeight - extra;
    }
  }
  function addTurn(question, kind, value = '', demo = false, sample) {
    const turn = {question,kind,value,demo,sample};
    history.push(turn);
    if (history.length > 40) { history.shift(); log.firstElementChild?.remove(); }
    try { sessionStorage.setItem(storageKey, JSON.stringify(history)); } catch {}
    render(turn);
    reveal();
  }
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (Array.isArray(saved)) history = saved.filter(t => t && typeof t.kind === 'string' &&
        typeof t.question === 'string' && typeof t.value === 'string').slice(-40);
    } catch {}
    if (!history.length) addTurn('', 'welcome');
    else history.forEach(render);
  }

  function classify(text) {
    const q = text.toLowerCase().replace(/ё/g,'е').replace(/[?!.,]+$/g,'').trim();
    const last = history.at(-1);
    const previous = isService(last?.value) ? last.value : '';
    const nails = /ногт|ногот|маник|педик|лак|френч|покрыт|стоп/.test(q);
    const group = /педик|стоп|на ног(ах|и|е)(?:\s|$)/.test(q) ? '2' : nails || /на руках/.test(q) ? '1'
      : /ресни|реснич|наращ|ламини|эффект|лэш/.test(q) ? '0' : '';
    if (/аллерг|диагноз|противопоказ|врач|беремен|воспал|болит|болезн|инфекц|медицин|отек|грибок|больн|зуд|чеш|покрасн|лекарств|травм|лечи|опасн|безопасн|гной|ожог/.test(q)) return ['medical'];
    if (/фото|снимок|снимк|картинк|распознай/.test(q) && !/работ|портфолио/.test(q)) return [nails && !local ? 'nailPhoto' : 'upload'];
    if (/акци|скидк|день рожден|дня рожден|сертификат|перв[оаы]\S* визит/.test(q)) return ['offers'];
    if (/подготов|перед визит|перед процедур|перед наращ|без туши|перед маник|перед педик/.test(q)) return ['prepare',group];
    if (/адрес|находитесь|находится|где вы|добраться|доех|график|контак|телефон|номер|расписан|работаете|часы работ|режим работ|время работы|до скольк|со скольк|когда открыт|выходн|проехать|как (вас )?найти/.test(q)) return ['address'];
    if (/администратор|связаться|консультац|телеграм|вотсап|whatsapp|telegram/.test(q)) return ['contact'];
    if (/портфолио|примеры|работ[ыау]|до и после/.test(q)) return effectOf(previous) && !group ? ['gallery', previous] : ['works'];
    const exact = catalog.find(s => q.includes(s.name.toLowerCase().replace(/ё/g,'е')));
    let service = exact?.id;
    if (!service) {
      if (/сняти|снять/.test(q)) service = group === '0' ? 'lashoff' : group === '2' ? 'pedioff' : 'geloff';
      else if (/коррекц/.test(q)) service = nails ? 'refill' : 'fix';
      else if (/лисий|лись|лисич|лис[ауы]|2\s*[dд]/.test(q)) service = effects.fox;
      else if (/кукол|3\s*[dд]/.test(q)) service = effects.doll;
      else if (/мокр|лучик/.test(q)) service = effects.wet;
      else if (/1[.,]5\s*[дd]?|легкий об/.test(q)) service = 'light';
      else if (/натуральн|естественн|классик|1\s*[dд]/.test(q) && !nails) service = effects.natural;
      else if (/ламини/.test(q)) service = 'lam';
      else if (/укреплен/.test(q)) service = 'strength';
      else if (/наращ|нараст/.test(q) && nails) service = 'nails';
      else if (/дизайн|френч/.test(q)) service = 'art';
      else if (/мини/.test(q) && group === '2') service = 'mini';
      else if (group === '1' || group === '2') {
        if (/без покрыт|без (гель[- ]?)?лака/.test(q)) service = group === '1' ? 'mani' : 'pedi';
        else if (/с покрыт|с гел|гель[- ]?лак/.test(q)) service = group === '1' ? 'manigel' : 'pedigel';
      }
    }
    if (/мастер|стаж|кто |у кого|специалист|лэшмейкер/.test(q) || people.some(p => q.includes(p.toLowerCase()))) {
      return ['team', service || group || (/кто|делает/.test(q) ? previous : '')];
    }
    if (/запис|заброни|свободн|окошк/.test(q) && !/стоит|цена/.test(q)) {
      if (service) return ['book',service];
      if (!group) return ['book',previous];
    }
    if (service) return ['service',service];
    if (/эффект|вариант|подобрать|как выбрать/.test(q) && !nails) return ['effects'];
    if (group) return ['group',group];
    if (/цен|стоит|стоимост|прайс|сколько|времен|длится|длительност|по чем/.test(q)) {
      return previous && !/прайс|цены/.test(q) ? ['service',previous] : ['prices'];
    }
    if (/^(привет|здравствуй(те)?|добрый (вечер|день)|доброе утро|начать|меню|услуги|что ты умеешь)$/.test(q)) return ['welcome'];
    return ['fallback'];
  }

  function controls() {
    const locked = Boolean(job || photo);
    log.inert = locked;
    input.disabled = el('chatMenu').disabled = locked;
    el('chatSend').disabled = locked || !input.value.trim();
    el('chatAttach').disabled = Boolean(job);
    el('chatAnalyze').disabled = !consent.checked || !photo || Boolean(job);
    progress.hidden = !job;
    progress.textContent = job?.text || '';
  }
  function discard() {
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = photo = null;
    el('chatImage').removeAttribute('src');
    file.value = '';
    consent.checked = false;
    preview.hidden = true;
  }
  function cancel() {
    job?.controller.abort();
    job = null;
    discard();
    controls();
  }
  function startJob(text) {
    job = {text,controller:new AbortController()};
    controls();
    reveal();
    return job.controller.signal;
  }
  function finish(signal) {
    if (job?.controller.signal !== signal) return false;
    job = null;
    controls();
    return true;
  }
  function pause(ms, signal) {
    return new Promise((resolve,reject) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => {clearTimeout(timer); reject(signal.reason);}, {once:true});
    });
  }
  async function ask(question, kind, value = '') {
    if (job || photo) return;
    const signal = startJob('Печатаю…');
    try { await pause(220, signal); } catch { return; }
    if (finish(signal)) addTurn(question,kind,value);
    if (chat.open && matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
  }

  // Уменьшаем изображение для превью и обработки, отбрасываем имя файла и EXIF.
  async function resize(source) {
    const bitmap = await createImageBitmap(source);
    const canvas = document.createElement('canvas');
    try {
      const scale = Math.min(1,1024 / Math.max(bitmap.width,bitmap.height));
      canvas.width = Math.max(1,Math.round(bitmap.width * scale));
      canvas.height = Math.max(1,Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    } finally { bitmap.close(); }
    const result = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.89));
    if (!result) throw new Error('resize');
    return result;
  }
  file.onchange = async () => {
    const source = file.files[0];
    if (!source || job) return;
    discard();
    if (!['image/jpeg','image/png','image/webp'].includes(source.type) || source.size > 10*1024*1024 || !source.size) {
      controls();
      addTurn('', 'badFile');
      return;
    }
    const signal = startJob('Готовлю фото…');
    try {
      const blob = await resize(source);
      if (!finish(signal)) return;
      photo = blob;
      previewURL = URL.createObjectURL(photo);
      el('chatImage').src = previewURL;
      el('chatPhotoTip').hidden = history.at(-1)?.kind === 'upload';
      preview.hidden = false;
      consent.checked = false;
      controls();
      consent.focus({preventScroll:true});
      reveal();
    } catch {
      if (finish(signal)) addTurn('', 'badFile');
    }
  };
  async function analyze(blob,signal) {
    if (local) return window.TonkoVision.analyze(blob,signal,text=>{
      if (job?.controller.signal !== signal) return;
      job.text=text;
      controls();
      reveal();
    });
    const data = new FormData();
    data.append('photo',blob,'lashes.jpg');
    data.append('consent','yes');
    data.append('mode',mode);
    const response = await fetch('/api/analyze-photo',{method:'POST',body:data,signal,mode:'same-origin',redirect:'error'});
    if (response.status === 429) throw new Error('limit');
    if (!response.ok) throw new Error('request');
    return response.json();
  }
  el('chatAnalyze').onclick = async () => {
    if (!photo || job || !consent.checked) return;
    const blob = photo;
    discard();
    const signal = startJob('Смотрю фото…');
    const controller = job.controller;
    const timer = local ? null : setTimeout(() => controller.abort(), 27000);
    try {
      const result = await analyze(blob,signal);
      if (local) {
        if (!finish(signal)) return;
        const {kind,group,serviceId,sample}=result;
        if (kind==='match' && photoServices[group]?.includes(serviceId) && isService(serviceId)) {
          addTurn('Подбор по фото','localPhoto',serviceId,false,sample);
        } else if (kind==='clarify' && photoServices[group]) {
          addTurn('Подбор по фото','clarify',String(group));
        } else addTurn('Подбор по фото',kind==='quality'?'quality':'unknown');
        return;
      }
      if (!result.ok || (mode === 'live' && result.demo)) throw new Error('result');
      if (!finish(signal)) return;
      const valid = isEffect(result.effect) && Number.isFinite(result.confidence) && result.confidence >= minEffectConfidence && result.confidence <= 1;
      addTurn('Фото ресниц', valid ? 'photo' : 'unknown', valid ? effects[result.effect] : '', mode !== 'live');
    } catch (e) {
      if (finish(signal)) addTurn(local ? 'Подбор по фото' : 'Фото ресниц', e.message === 'limit' ? 'limit' : 'error');
    } finally { clearTimeout(timer); }
  };
  el('chatForm').onsubmit = e => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || job || photo) return;
    input.value = '';
    ask(question,...classify(question));
  };
  log.onclick = e => {
    const b = e.target.closest('button[data-action]');
    if (!b || job || photo) return;
    const {action:kind,value} = b.dataset;
    if (kind === 'attach') file.click();
    else if (kind === 'book') {
      if (value && !isService(value)) return;
      chat.close();
      window.TonkoBooking.open(value ? {pick:value} : {});
    } else {
      ask(['group','service'].includes(kind) ? b.textContent.split(' · ')[0] : b.textContent, kind, value);
    }
  };
  el('chatMenu').onclick = () => ask('Меню','welcome');
  el('chatReset').onclick = () => {
    input.value = '';
    cancel();
    history = [];
    log.replaceChildren();
    addTurn('','welcome');
    el('chatClose').focus({preventScroll:true});
  };
  el('chatDiscard').onclick = () => { cancel(); el('chatAttach').focus({preventScroll:true}); reveal(); };
  el('chatAttach').onclick = () => file.click();
  input.oninput = consent.onchange = controls;
  launcher.onclick = () => {
    if (!log.childElementCount) restore();
    chat.showModal();
    launcher.setAttribute('aria-expanded','true');
    reveal();
  };
  el('chatClose').onclick = () => chat.close();
  chat.onclick = e => {
    if (e.target !== chat) return;
    const r = chat.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) chat.close();
  };
  chat.onclose = () => {
    cancel();
    launcher.setAttribute('aria-expanded','false');
  };
  window.addEventListener('pagehide',cancel);
  controls();
  launcher.hidden = false;
  if (location.hash === '#chat') launcher.click();
})();
