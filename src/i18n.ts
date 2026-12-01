/** Languages the UI copy and default greeting are available in. */
export type Language = 'en' | 'fr' | 'zh' | 'es' | 'ru';

export const SUPPORTED_LANGUAGES: readonly Language[] = ['en', 'fr', 'zh', 'es', 'ru'];
export const DEFAULT_LANGUAGE: Language = 'en';

const ALIASES: Record<string, Language> = {
  english: 'en',
  french: 'fr',
  francais: 'fr',
  français: 'fr',
  chinese: 'zh',
  中文: 'zh',
  spanish: 'es',
  espanol: 'es',
  español: 'es',
  russian: 'ru',
  русский: 'ru',
};

/**
 * Maps any language hint ("fr", "fr-FR", "zh_Hans", "Español"…) to a supported
 * language. Anything unknown or missing falls back to English.
 */
export function normalizeLanguage(raw: string | null | undefined): Language {
  const v = raw?.trim().toLowerCase();
  if (!v) return DEFAULT_LANGUAGE;
  if (ALIASES[v]) return ALIASES[v];
  const base = v.split(/[-_]/)[0];
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(base) ? (base as Language) : DEFAULT_LANGUAGE;
}

export interface StepCopy {
  title: string;
  desc: string;
}

/** Tip copy per input mode, in the order the guide shows them. */
export interface StepsCopy {
  envelope: [StepCopy];
  /** orbit, zoom, open a photo */
  explore: [StepCopy, StepCopy, StepCopy];
  photo: [StepCopy];
}

export interface Strings {
  defaultGreeting: string;
  /** Sentence body used with the deprecated `firstName` option. */
  legacyGreetingBody: string;
  soundHint: string;
  toggleSound: string;
  guide: {
    title: string;
    show: string;
    label: string;
    inputMethod: string;
    hand: string;
    mouse: string;
    touch: string;
    minimise: string;
    prevTip: string;
    nextTip: string;
    tip: (n: number, title: string) => string;
    cameraStarting: string;
    cameraShowHand: string;
    cameraHandDetected: string;
    cameraMirrored: string;
  };
  steps: { hand: StepsCopy; mouse: StepsCopy; touch: StepsCopy };
  cameraHint: {
    prompt: { title: string; text: string };
    denied: { title: string; text: string };
    dismiss: string;
  };
}

const EN: Strings = {
  defaultGreeting: 'Alexis, thank you for a wonderful year',
  legacyGreetingBody: 'Thank you for a wonderful year',
  soundHint: '🔊 Turn on sound for the full experience',
  toggleSound: 'Toggle sound',
  guide: {
    title: 'How to explore',
    show: 'Show controls guide',
    label: 'Controls guide',
    inputMethod: 'Input method',
    hand: 'Hand',
    mouse: 'Mouse',
    touch: 'Touch',
    minimise: 'Minimise guide',
    prevTip: 'Previous tip',
    nextTip: 'Next tip',
    tip: (n, t) => `Tip ${n}: ${t}`,
    cameraStarting: 'Starting camera…',
    cameraShowHand: 'Show your hand to the camera',
    cameraHandDetected: 'Hand detected',
    cameraMirrored: 'Your movements are mirrored',
  },
  steps: {
    hand: {
      envelope: [{ title: 'Pinch to open', desc: 'Touch your thumb and index fingertips together, or just click / tap.' }],
      explore: [
        { title: 'Pinch & drag to orbit', desc: 'Hold a pinch and move your hand to turn around the tree.' },
        { title: 'Pinch with both hands to zoom', desc: 'Move your hands apart to zoom in, together to zoom out.' },
        { title: 'Point & hold to open a photo', desc: 'Aim at a Polaroid with your index finger and hold still for 1 second.' },
      ],
      photo: [{ title: 'Open palm to release the photo', desc: 'Show a flat, open hand for half a second.' }],
    },
    mouse: {
      envelope: [{ title: 'Click or tap to open', desc: 'Anywhere on the envelope.' }],
      explore: [
        { title: 'Drag to orbit', desc: 'Click and drag to turn around the tree.' },
        { title: 'Scroll to zoom', desc: 'Use the mouse wheel to zoom in and out.' },
        { title: 'Click a photo to open it', desc: 'Click any Polaroid to enlarge it.' },
      ],
      photo: [{ title: 'Click again to release the photo', desc: 'Or press Esc.' }],
    },
    touch: {
      envelope: [{ title: 'Tap to open', desc: 'Anywhere on the envelope.' }],
      explore: [
        { title: 'Swipe to orbit', desc: 'Drag one finger across the screen to turn around the tree.' },
        { title: 'Pinch with two fingers to zoom', desc: 'Spread your fingers to zoom in, pinch to zoom out.' },
        { title: 'Tap a photo to open it', desc: 'Tap any Polaroid to enlarge it.' },
      ],
      photo: [{ title: 'Tap again to release the photo', desc: 'Anywhere on the screen.' }],
    },
  },
  cameraHint: {
    prompt: {
      title: 'Allow your camera',
      text: 'Click “Allow” in the browser prompt up here to steer the tree with hand gestures — the full experience. Video never leaves your device.',
    },
    denied: {
      title: 'Camera is blocked',
      text: 'Click the camera icon next to the address bar, choose “Allow”, then reload to steer the tree with your hands.',
    },
    dismiss: 'Dismiss camera hint',
  },
};

const FR: Strings = {
  defaultGreeting: 'Alexis, merci pour cette merveilleuse année',
  legacyGreetingBody: 'Merci pour cette merveilleuse année',
  soundHint: '🔊 Activez le son pour profiter pleinement de l’expérience',
  toggleSound: 'Activer / couper le son',
  guide: {
    title: 'Comment explorer',
    show: 'Afficher le guide des commandes',
    label: 'Guide des commandes',
    inputMethod: 'Mode de contrôle',
    hand: 'Main',
    mouse: 'Souris',
    touch: 'Tactile',
    minimise: 'Réduire le guide',
    prevTip: 'Conseil précédent',
    nextTip: 'Conseil suivant',
    tip: (n, t) => `Conseil ${n} : ${t}`,
    cameraStarting: 'Démarrage de la caméra…',
    cameraShowHand: 'Montrez votre main à la caméra',
    cameraHandDetected: 'Main détectée',
    cameraMirrored: 'Vos mouvements sont en miroir',
  },
  steps: {
    hand: {
      envelope: [{ title: 'Pincez pour ouvrir', desc: 'Rapprochez le pouce et l’index jusqu’à ce qu’ils se touchent, ou cliquez / touchez simplement.' }],
      explore: [
        { title: 'Pincez et déplacez pour tourner', desc: 'Gardez le pincement et bougez la main pour tourner autour du sapin.' },
        { title: 'Pincez avec les deux mains pour zoomer', desc: 'Écartez les mains pour zoomer, rapprochez-les pour dézoomer.' },
        { title: 'Pointez et maintenez pour ouvrir une photo', desc: 'Visez un Polaroid avec l’index et restez immobile 1 seconde.' },
      ],
      photo: [{ title: 'Main ouverte pour relâcher la photo', desc: 'Montrez une main bien ouverte pendant une demi-seconde.' }],
    },
    mouse: {
      envelope: [{ title: 'Cliquez ou touchez pour ouvrir', desc: 'N’importe où sur l’enveloppe.' }],
      explore: [
        { title: 'Faites glisser pour tourner', desc: 'Cliquez et faites glisser pour tourner autour du sapin.' },
        { title: 'Défilez pour zoomer', desc: 'Utilisez la molette de la souris pour zoomer et dézoomer.' },
        { title: 'Cliquez sur une photo pour l’ouvrir', desc: 'Cliquez sur un Polaroid pour l’agrandir.' },
      ],
      photo: [{ title: 'Cliquez à nouveau pour relâcher la photo', desc: 'Ou appuyez sur Échap.' }],
    },
    touch: {
      envelope: [{ title: 'Touchez pour ouvrir', desc: 'N’importe où sur l’enveloppe.' }],
      explore: [
        { title: 'Balayez pour tourner', desc: 'Faites glisser un doigt sur l’écran pour tourner autour du sapin.' },
        { title: 'Pincez à deux doigts pour zoomer', desc: 'Écartez les doigts pour zoomer, rapprochez-les pour dézoomer.' },
        { title: 'Touchez une photo pour l’ouvrir', desc: 'Touchez un Polaroid pour l’agrandir.' },
      ],
      photo: [{ title: 'Touchez à nouveau pour relâcher la photo', desc: 'N’importe où sur l’écran.' }],
    },
  },
  cameraHint: {
    prompt: {
      title: 'Autorisez votre caméra',
      text: 'Cliquez sur « Autoriser » dans la demande du navigateur, ici en haut, pour piloter le sapin avec vos mains — l’expérience complète. La vidéo ne quitte jamais votre appareil.',
    },
    denied: {
      title: 'La caméra est bloquée',
      text: 'Cliquez sur l’icône de caméra près de la barre d’adresse, choisissez « Autoriser », puis rechargez la page pour piloter le sapin avec vos mains.',
    },
    dismiss: 'Fermer l’aide sur la caméra',
  },
};

const ZH: Strings = {
  defaultGreeting: 'Alexis，感谢这美好的一年',
  legacyGreetingBody: '感谢这美好的一年',
  soundHint: '🔊 开启声音，获得完整体验',
  toggleSound: '开启 / 关闭声音',
  guide: {
    title: '探索指南',
    show: '显示操作指南',
    label: '操作指南',
    inputMethod: '输入方式',
    hand: '手势',
    mouse: '鼠标',
    touch: '触控',
    minimise: '收起指南',
    prevTip: '上一条提示',
    nextTip: '下一条提示',
    tip: (n, t) => `提示 ${n}：${t}`,
    cameraStarting: '正在启动摄像头…',
    cameraShowHand: '请将手展示给摄像头',
    cameraHandDetected: '已检测到手',
    cameraMirrored: '画面为镜像显示',
  },
  steps: {
    hand: {
      envelope: [{ title: '捏合以打开', desc: '将拇指与食指指尖捏在一起，或直接点击 / 轻触。' }],
      explore: [
        { title: '捏住并拖动以环绕', desc: '保持捏合并移动手，即可绕着圣诞树旋转。' },
        { title: '双手捏合以缩放', desc: '双手分开放大，靠拢缩小。' },
        { title: '指向并停留以打开照片', desc: '用食指对准一张拍立得照片，保持静止 1 秒。' },
      ],
      photo: [{ title: '张开手掌以放回照片', desc: '张开手掌并保持半秒。' }],
    },
    mouse: {
      envelope: [{ title: '点击或轻触以打开', desc: '点击信封任意位置。' }],
      explore: [
        { title: '拖动以环绕', desc: '按住并拖动，即可绕着圣诞树旋转。' },
        { title: '滚动以缩放', desc: '使用鼠标滚轮放大或缩小。' },
        { title: '点击照片以打开', desc: '点击任意拍立得照片即可放大。' },
      ],
      photo: [{ title: '再次点击以放回照片', desc: '或按 Esc 键。' }],
    },
    touch: {
      envelope: [{ title: '轻触以打开', desc: '轻触信封任意位置。' }],
      explore: [
        { title: '滑动以环绕', desc: '单指在屏幕上滑动，即可绕着圣诞树旋转。' },
        { title: '双指捏合以缩放', desc: '双指张开放大，捏合缩小。' },
        { title: '轻触照片以打开', desc: '轻触任意拍立得照片即可放大。' },
      ],
      photo: [{ title: '再次轻触以放回照片', desc: '轻触屏幕任意位置。' }],
    },
  },
  cameraHint: {
    prompt: {
      title: '允许使用摄像头',
      text: '点击上方浏览器提示中的“允许”，即可用手势操控圣诞树，获得完整体验。视频不会离开您的设备。',
    },
    denied: {
      title: '摄像头已被阻止',
      text: '点击地址栏旁的摄像头图标，选择“允许”，然后刷新页面，即可用手势操控圣诞树。',
    },
    dismiss: '关闭摄像头提示',
  },
};

const ES: Strings = {
  defaultGreeting: 'Alexis, gracias por un año maravilloso',
  legacyGreetingBody: 'Gracias por un año maravilloso',
  soundHint: '🔊 Activa el sonido para disfrutar de la experiencia completa',
  toggleSound: 'Activar / silenciar el sonido',
  guide: {
    title: 'Cómo explorar',
    show: 'Mostrar la guía de controles',
    label: 'Guía de controles',
    inputMethod: 'Método de control',
    hand: 'Mano',
    mouse: 'Ratón',
    touch: 'Táctil',
    minimise: 'Minimizar la guía',
    prevTip: 'Consejo anterior',
    nextTip: 'Consejo siguiente',
    tip: (n, t) => `Consejo ${n}: ${t}`,
    cameraStarting: 'Iniciando la cámara…',
    cameraShowHand: 'Muestra tu mano a la cámara',
    cameraHandDetected: 'Mano detectada',
    cameraMirrored: 'Tus movimientos se ven en espejo',
  },
  steps: {
    hand: {
      envelope: [{ title: 'Pellizca para abrir', desc: 'Junta las yemas del pulgar y el índice, o simplemente haz clic / toca.' }],
      explore: [
        { title: 'Pellizca y arrastra para girar', desc: 'Mantén el pellizco y mueve la mano para girar alrededor del árbol.' },
        { title: 'Pellizca con ambas manos para hacer zoom', desc: 'Separa las manos para acercar y júntalas para alejar.' },
        { title: 'Señala y mantén para abrir una foto', desc: 'Apunta a una Polaroid con el índice y quédate quieto 1 segundo.' },
      ],
      photo: [{ title: 'Mano abierta para soltar la foto', desc: 'Muestra la mano abierta y extendida durante medio segundo.' }],
    },
    mouse: {
      envelope: [{ title: 'Haz clic o toca para abrir', desc: 'En cualquier parte del sobre.' }],
      explore: [
        { title: 'Arrastra para girar', desc: 'Haz clic y arrastra para girar alrededor del árbol.' },
        { title: 'Desplaza para hacer zoom', desc: 'Usa la rueda del ratón para acercar y alejar.' },
        { title: 'Haz clic en una foto para abrirla', desc: 'Haz clic en cualquier Polaroid para ampliarla.' },
      ],
      photo: [{ title: 'Haz clic de nuevo para soltar la foto', desc: 'O pulsa Esc.' }],
    },
    touch: {
      envelope: [{ title: 'Toca para abrir', desc: 'En cualquier parte del sobre.' }],
      explore: [
        { title: 'Desliza para girar', desc: 'Arrastra un dedo por la pantalla para girar alrededor del árbol.' },
        { title: 'Pellizca con dos dedos para hacer zoom', desc: 'Separa los dedos para acercar y júntalos para alejar.' },
        { title: 'Toca una foto para abrirla', desc: 'Toca cualquier Polaroid para ampliarla.' },
      ],
      photo: [{ title: 'Toca de nuevo para soltar la foto', desc: 'En cualquier parte de la pantalla.' }],
    },
  },
  cameraHint: {
    prompt: {
      title: 'Permite el acceso a la cámara',
      text: 'Haz clic en «Permitir» en el aviso del navegador, aquí arriba, para manejar el árbol con gestos de la mano: la experiencia completa. El vídeo nunca sale de tu dispositivo.',
    },
    denied: {
      title: 'La cámara está bloqueada',
      text: 'Haz clic en el icono de la cámara junto a la barra de direcciones, elige «Permitir» y recarga la página para manejar el árbol con las manos.',
    },
    dismiss: 'Cerrar el aviso de la cámara',
  },
};

const RU: Strings = {
  defaultGreeting: 'Alexis, спасибо за чудесный год',
  legacyGreetingBody: 'Спасибо за чудесный год',
  soundHint: '🔊 Включите звук для полного впечатления',
  toggleSound: 'Включить / выключить звук',
  guide: {
    title: 'Как исследовать',
    show: 'Показать подсказки по управлению',
    label: 'Подсказки по управлению',
    inputMethod: 'Способ управления',
    hand: 'Рука',
    mouse: 'Мышь',
    touch: 'Касание',
    minimise: 'Свернуть подсказки',
    prevTip: 'Предыдущая подсказка',
    nextTip: 'Следующая подсказка',
    tip: (n, t) => `Подсказка ${n}: ${t}`,
    cameraStarting: 'Запуск камеры…',
    cameraShowHand: 'Покажите руку камере',
    cameraHandDetected: 'Рука обнаружена',
    cameraMirrored: 'Изображение зеркальное',
  },
  steps: {
    hand: {
      envelope: [{ title: 'Сведите пальцы, чтобы открыть', desc: 'Соедините кончики большого и указательного пальцев или просто нажмите / коснитесь.' }],
      explore: [
        { title: 'Сведите пальцы и ведите для вращения', desc: 'Удерживая пальцы сведёнными, двигайте рукой, чтобы облететь ёлку.' },
        { title: 'Сведите пальцы обеих рук для масштаба', desc: 'Разведите руки, чтобы приблизить, сведите — чтобы отдалить.' },
        { title: 'Укажите и задержите, чтобы открыть фото', desc: 'Наведите указательный палец на полароид и не двигайтесь 1 секунду.' },
      ],
      photo: [{ title: 'Раскрытая ладонь отпускает фото', desc: 'Покажите раскрытую ладонь на полсекунды.' }],
    },
    mouse: {
      envelope: [{ title: 'Нажмите, чтобы открыть', desc: 'В любом месте конверта.' }],
      explore: [
        { title: 'Перетаскивайте для вращения', desc: 'Зажмите кнопку мыши и ведите, чтобы облететь ёлку.' },
        { title: 'Прокрутите для масштаба', desc: 'Колесо мыши приближает и отдаляет.' },
        { title: 'Нажмите на фото, чтобы открыть', desc: 'Нажмите на любой полароид, чтобы увеличить его.' },
      ],
      photo: [{ title: 'Нажмите ещё раз, чтобы отпустить фото', desc: 'Или нажмите Esc.' }],
    },
    touch: {
      envelope: [{ title: 'Коснитесь, чтобы открыть', desc: 'В любом месте конверта.' }],
      explore: [
        { title: 'Проведите пальцем для вращения', desc: 'Ведите одним пальцем по экрану, чтобы облететь ёлку.' },
        { title: 'Сведите два пальца для масштаба', desc: 'Разведите пальцы, чтобы приблизить, сведите — чтобы отдалить.' },
        { title: 'Коснитесь фото, чтобы открыть', desc: 'Коснитесь любого полароида, чтобы увеличить его.' },
      ],
      photo: [{ title: 'Коснитесь ещё раз, чтобы отпустить фото', desc: 'В любом месте экрана.' }],
    },
  },
  cameraHint: {
    prompt: {
      title: 'Разрешите доступ к камере',
      text: 'Нажмите «Разрешить» в запросе браузера здесь, наверху, чтобы управлять ёлкой жестами — так впечатление будет полным. Видео не покидает ваше устройство.',
    },
    denied: {
      title: 'Камера заблокирована',
      text: 'Нажмите на значок камеры рядом с адресной строкой, выберите «Разрешить» и перезагрузите страницу, чтобы управлять ёлкой руками.',
    },
    dismiss: 'Закрыть подсказку о камере',
  },
};

const STRINGS: Record<Language, Strings> = { en: EN, fr: FR, zh: ZH, es: ES, ru: RU };

/** UI copy for a language (any hint accepted; unknown → English). */
export function stringsFor(language?: string | null): Strings {
  return STRINGS[normalizeLanguage(language)];
}
