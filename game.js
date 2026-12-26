/* Zib & the Fuzzy Friends game logic (kept in its own file so the page's security policy can block any inline script). */
(() => {
  // ================= helpers =================
  const $ = id => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }
  function starPath(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  // ================= saved progress =================
  const KEY = 'zib-fuzzy-friends-v1';
  let P = { stars: 0, played: {}, calm: reduceMotion, read: false, sound: false };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) P = Object.assign(P, s); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };

  // ================= languages =================
  // [English, Español, Français, Português, 中文]
  const ROWS = [
    // ---- general ----
    [`Calm mode is on. Everything is softer and slower.`, `El modo calma está activado. Todo es más suave y lento.`, `Le mode calme est activé. Tout est plus doux et plus lent.`, `O modo calmo está ligado. Tudo fica mais suave e mais lento.`, `平静模式已打开。一切都会更柔和、更慢。`],
    [`Calm mode is off.`, `El modo calma está desactivado.`, `Le mode calme est désactivé.`, `O modo calmo está desligado.`, `平静模式已关闭。`],
    [`Okay! I will read everything out loud.`, `¡Muy bien! Leeré todo en voz alta.`, `D'accord ! Je vais tout lire à voix haute.`, `Combinado! Vou ler tudo em voz alta.`, `好的！我会把所有内容大声读出来。`],
    [`Okay, I will stay quiet.`, `Está bien, me quedaré callado.`, `D'accord, je reste silencieux.`, `Tudo bem, vou ficar quietinho.`, `好的，我会保持安静。`],
    [`Welcome back! Pick any game you like.`, `¡Hola de nuevo! Elige el juego que quieras.`, `Re-bonjour ! Choisis le jeu que tu veux.`, `Que bom te ver de novo! Escolha o jogo que quiser.`, `欢迎回来！选一个你喜欢的游戏吧。`],
    [`Great job today! Pick another game or take a rest.`, `¡Muy buen trabajo hoy! Elige otro juego o descansa.`, `Super travail aujourd'hui ! Choisis un autre jeu ou fais une pause.`, `Mandou muito bem hoje! Escolha outro jogo ou descanse um pouco.`, `今天做得真棒！再选一个游戏，或者休息一下吧。`],
    [`{text} You earned a star and found a new friend: {name}!`, `{text} ¡Ganaste una estrella y encontraste un nuevo amigo: {name}!`, `{text} Tu as gagné une étoile et trouvé un nouvel ami : {name} !`, `{text} Você ganhou uma estrela e encontrou um novo amigo: {name}!`, `{text} 你得到了一颗星星，还认识了新朋友：{name}！`],
    [`Yay! You found a new friend. Say hi to {name}!`, `¡Bien! Encontraste un nuevo amigo. ¡Saluda a {name}!`, `Youpi ! Tu as un nouvel ami. Dis bonjour à {name} !`, `Oba! Você encontrou um novo amigo. Diga oi para {name}!`, `耶！你认识了一个新朋友。跟{name}打个招呼吧！`],
    [`{text} You earned a star!`, `{text} ¡Ganaste una estrella!`, `{text} Tu as gagné une étoile !`, `{text} Você ganhou uma estrela!`, `{text} 你得到了一颗星星！`],
    [`You did it! I am so proud of you.`, `¡Lo lograste! Estoy muy orgulloso de ti.`, `Tu as réussi ! Je suis si fier de toi.`, `Você conseguiu! Estou muito orgulhoso de você.`, `你做到了！我真为你骄傲。`],
    [`You have met {n} friends. Earn {k} more stars to meet the next one.`, `Has conocido a {n} amigos. Gana {k} estrellas más para conocer al siguiente.`, `Tu as rencontré {n} amis. Gagne encore {k} étoiles pour rencontrer le suivant.`, `Você conheceu {n} amigos. Ganhe mais {k} estrelas para conhecer o próximo.`, `你已经认识了{n}个朋友。再得到{k}颗星星就能认识下一个。`],
    [`You have met {n} friends. Earn 1 more star to meet the next one.`, `Has conocido a {n} amigos. Gana 1 estrella más para conocer al siguiente.`, `Tu as rencontré {n} amis. Gagne encore 1 étoile pour rencontrer le suivant.`, `Você conheceu {n} amigos. Ganhe mais 1 estrela para conhecer o próximo.`, `你已经认识了{n}个朋友。再得到1颗星星就能认识下一个。`],
    [`You met every fuzzy friend!`, `¡Conociste a todos los amigos peludos!`, `Tu as rencontré tous les amis tout doux !`, `Você conheceu todos os amigos peludos!`, `你认识了所有的毛绒朋友！`],
    [`{n} stars earned`, `{n} estrellas ganadas`, `{n} étoiles gagnées`, `{n} estrelas ganhas`, `已得到{n}颗星星`],
    [`Next friend →`, `Siguiente amigo →`, `Ami suivant →`, `Próximo amigo →`, `下一位朋友 →`],
    [`Finish ★`, `Terminar ★`, `Terminer ★`, `Terminar ★`, `完成 ★`],
    [`Friend {i} of {n}`, `Amigo {i} de {n}`, `Ami {i} sur {n}`, `Amigo {i} de {n}`, `第{i}位朋友，共{n}位`],

    // ---- static page text ----
    [`Zib <span>&amp;</span> the Fuzzy Friends`, `Zib <span>y</span> los Amigos Peludos`, `Zib <span>et</span> les Amis tout Doux`, `Zib <span>e</span> os Amigos Peludos`, `Zib <span>和</span>毛绒朋友们`],
    [`Tap the button to start!`, `¡Toca el botón para empezar!`, `Touche le bouton pour commencer !`, `Toque no botão para começar!`, `点按钮开始吧！`],
    [`let's play!`, `¡a jugar!`, `on joue !`, `vamos brincar!`, `一起玩吧！`],
    [`yay, let's go!`, `¡bien, vamos!`, `youpi, on y va !`, `oba, vamos lá!`, `耶，出发啦！`],
    [`Hi! I'm Zib. Pick a planet, and let's practice together!`, `¡Hola! Soy Zib. ¡Elige un planeta y practiquemos juntos!`, `Salut ! Je suis Zib. Choisis une planète, et on s'entraîne ensemble !`, `Oi! Eu sou o Zib. Escolha um planeta e vamos praticar juntos!`, `嗨！我是Zib。选一个星球，我们一起练习吧！`],
    [`Where should we fly?`, `¿A dónde volamos?`, `On s'envole où ?`, `Para onde vamos voar?`, `我们飞去哪里？`],
    [`New!`, `¡Nuevo!`, `Nouveau !`, `Novo!`, `新！`],
    [`Balloon<br>Breathing`, `Respiración<br>del globo`, `Respiration<br>du ballon`, `Respiração<br>do balão`, `气球<br>呼吸`],
    [`Feelings<br>Faces`, `Caras de<br>sentimientos`, `Visages des<br>émotions`, `Caras dos<br>sentimentos`, `情绪<br>表情`],
    [`Gold Star<br>Catch`, `Atrapa la<br>estrella dorada`, `Attrape<br>l'étoile d'or`, `Pegue a<br>estrela dourada`, `抓住<br>金星星`],
    [`First,<br>Then`, `Primero,<br>después`, `D'abord,<br>ensuite`, `Primeiro,<br>depois`, `先做，<br>再做`],
    [`Squeeze<br>&amp; Melt`, `Aprieta<br>y derrite`, `Serre<br>et fonds`, `Aperte<br>e derreta`, `用力<br>和融化`],
    [`Copy Cat<br>Lights`, `Luces<br>copionas`, `Les lumières<br>en écho`, `Luzes<br>imitadoras`, `模仿<br>灯光`],
    [`Kind<br>Words`, `Palabras<br>amables`, `Mots<br>gentils`, `Palavras<br>gentis`, `友善<br>的话`],
    [`Time to<br>Switch`, `Hora de<br>cambiar`, `L'heure de<br>changer`, `Hora de<br>trocar`, `换活动<br>时间`],
    [`Your fuzzy friends`, `Tus amigos peludos`, `Tes amis tout doux`, `Seus amigos peludos`, `你的毛绒朋友`],
    [`Balloon Breathing`, `Respiración del globo`, `Respiration du ballon`, `Respiração do balão`, `气球呼吸`],
    [`Feelings Faces`, `Caras de sentimientos`, `Visages des émotions`, `Caras dos sentimentos`, `情绪表情`],
    [`Gold Star Catch`, `Atrapa la estrella dorada`, `Attrape l'étoile d'or`, `Pegue a estrela dourada`, `抓住金星星`],
    [`First, Then`, `Primero, después`, `D'abord, ensuite`, `Primeiro, depois`, `先做，再做`],
    [`Squeeze &amp; Melt`, `Aprieta y derrite`, `Serre et fonds`, `Aperte e derreta`, `用力和融化`],
    [`Copy Cat Lights`, `Luces copionas`, `Les lumières en écho`, `Luzes imitadoras`, `模仿灯光`],
    [`Kind Words`, `Palabras amables`, `Mots gentils`, `Palavras gentis`, `友善的话`],
    [`Time to Switch`, `Hora de cambiar`, `L'heure de changer`, `Hora de trocar`, `换活动时间`],
    [`Tap the steps in the right order.`, `Toca los pasos en el orden correcto.`, `Touche les étapes dans le bon ordre.`, `Toque nos passos na ordem certa.`, `按正确的顺序点击步骤。`],
    [`You did it!`, `¡Lo lograste!`, `Tu as réussi !`, `Você conseguiu!`, `你做到了！`],
    [`Play again`, `Jugar otra vez`, `Rejouer`, `Jogar de novo`, `再玩一次`],
    [`Home`, `Inicio`, `Accueil`, `Início`, `首页`],
    [`Done`, `Listo`, `Terminé`, `Pronto`, `完成`],
    [`Stars`, `Estrellas`, `Étoiles`, `Estrelas`, `星星`],
    [`Grown-up corner: settings`, `Rincón de adultos: ajustes`, `Coin des adultes : réglages`, `Cantinho dos adultos: configurações`, `大人专区：设置`],
    [`Grown-up corner`, `Rincón de adultos`, `Coin des adultes`, `Cantinho dos adultos`, `大人专区`],
    [`Calm mode`, `Modo calma`, `Mode calme`, `Modo calmo`, `平静模式`],
    [`Softer colors, less motion, no confetti`, `Colores más suaves, menos movimiento, sin confeti`, `Couleurs plus douces, moins de mouvement, pas de confettis`, `Cores mais suaves, menos movimento, sem confete`, `颜色更柔和，动作更少，没有彩带`],
    [`Read to me`, `Léeme`, `Lis-moi`, `Leia para mim`, `读给我听`],
    [`Zib reads every message out loud`, `Zib lee cada mensaje en voz alta`, `Zib lit chaque message à voix haute`, `Zib lê cada mensagem em voz alta`, `Zib会大声读出每条消息`],
    [`Sounds`, `Sonidos`, `Sons`, `Sons`, `音效`],
    [`Soft chimes, off to start`, `Campanitas suaves, apagadas al inicio`, `Petits carillons doux, désactivés au départ`, `Sininhos suaves, desligados no início`, `轻柔的铃声，默认关闭`],
    [`Language`, `Idioma`, `Langue`, `Idioma`, `语言`],
    [`Voice`, `Voz`, `Voix`, `Voz`, `朗读声音`],
    [`Automatic`, `Automática`, `Automatique`, `Automática`, `自动`],
    [`Voice speed`, `Velocidad de la voz`, `Vitesse de la voix`, `Velocidade da voz`, `语速`],
    [`Voice pitch`, `Tono de la voz`, `Hauteur de la voix`, `Tom da voz`, `音调`],
    [`Slow`, `Lenta`, `Lente`, `Devagar`, `慢`],
    [`Fast`, `Rápida`, `Rapide`, `Rápida`, `快`],
    [`Low`, `Grave`, `Grave`, `Grave`, `低沉`],
    [`Squeaky`, `Aguda`, `Aiguë`, `Fininha`, `尖细`],
    [`Test voice`, `Probar voz`, `Tester la voix`, `Testar voz`, `试听`],
    [`Hi! I'm {name}. Pick a planet, and let's practice together!`, `¡Hola! Soy {name}. ¡Elige un planeta y practiquemos juntos!`, `Salut ! Je suis {name}. Choisis une planète, et on s'entraîne ensemble !`, `Oi! Eu sou {name}. Escolha um planeta e vamos praticar juntos!`, `嗨！我是{name}。选一个星球，我们一起练习吧！`],
    [`Hi! I'm {name}. This is how I sound.`, `¡Hola! Soy {name}. Así suena mi voz.`, `Salut ! Je suis {name}. Voilà ma voix.`, `Oi! Eu sou {name}. Essa é a minha voz.`, `嗨！我是{name}。这就是我的声音。`],
    [`Pick a voice`, `Elige una voz`, `Choisis une voix`, `Escolha uma voz`, `选一个声音`],
    [`Squeaky alien`, `Alien chillón`, `Alien rigolo`, `Alien fininho`, `尖声小外星人`],
    [`Calm and gentle`, `Tranquila y dulce`, `Calme et douce`, `Calma e gentil`, `温柔又平静`],
    [`Gentle giant`, `Gigante amable`, `Gentil géant`, `Gigante gentil`, `温和的大个子`],
    [`Voice off`, `Sin voz`, `Sans voix`, `Sem voz`, `不要声音`],
    [`Device voice`, `Voz del dispositivo`, `Voix de l'appareil`, `Voz do aparelho`, `设备自带声音`],
    [`Character voice`, `Voz del personaje`, `Voix du personnage`, `Voz do personagem`, `角色声音`],
    [`Hi! I'm Zib. This is how I sound.`, `¡Hola! Soy Zib. Así suena mi voz.`, `Salut ! Je suis Zib. Voilà ma voix.`, `Oi! Eu sou o Zib. Essa é a minha voz.`, `嗨！我是Zib。这就是我的声音。`],
    [`This device has no voice for this language yet, so Zib will use the closest one. You can add voices in your device settings.`, `Este dispositivo aún no tiene una voz para este idioma, así que Zib usará la más parecida. Puedes agregar voces en los ajustes del dispositivo.`, `Cet appareil n'a pas encore de voix pour cette langue, alors Zib utilisera la plus proche. Vous pouvez ajouter des voix dans les réglages de l'appareil.`, `Este aparelho ainda não tem uma voz para este idioma, então o Zib vai usar a mais parecida. Você pode adicionar vozes nas configurações do aparelho.`, `这台设备还没有这种语言的声音，Zib会用最接近的声音。你可以在设备设置里添加声音。`],
    [`Each game practices one skill in short, low-pressure rounds:`, `Cada juego practica una habilidad en rondas cortas y sin presión:`, `Chaque jeu fait travailler une compétence en manches courtes et sans pression :`, `Cada jogo pratica uma habilidade em rodadas curtas e sem pressão:`, `每个游戏都在简短、轻松的回合中练习一项技能：`],
    [`<b>Balloon Breathing</b>: slow belly breathing (about 4 seconds in, 5 seconds out), then a body check-in.`, `<b>Respiración del globo</b>: respiración lenta con el abdomen (unos 4 segundos para inhalar y 5 para exhalar), y luego revisar cómo se siente el cuerpo.`, `<b>Respiration du ballon</b> : respiration lente par le ventre (environ 4 secondes pour inspirer, 5 pour expirer), puis un petit point sur le ressenti du corps.`, `<b>Respiração do balão</b>: respiração lenta pela barriga (cerca de 4 segundos para inspirar e 5 para expirar), depois uma checagem de como o corpo está.`, `<b>气球呼吸</b>：慢慢地腹式呼吸（吸气约4秒，呼气约5秒），然后感受一下身体。`],
    [`<b>Feelings Faces</b>: reading facial cues, naming the feeling, and choosing a safe coping idea.`, `<b>Caras de sentimientos</b>: leer las expresiones de la cara, nombrar el sentimiento y elegir una forma segura de afrontarlo.`, `<b>Visages des émotions</b> : lire les expressions du visage, nommer l'émotion et choisir une façon sûre d'y faire face.`, `<b>Caras dos sentimentos</b>: ler as expressões do rosto, dar nome ao sentimento e escolher uma forma segura de lidar com ele.`, `<b>情绪表情</b>：读懂面部表情，说出情绪的名字，并选择一个安全的应对办法。`],
    [`<b>Gold Star Catch</b>: selective attention (only gold) and impulse control (freeze on red, then wait).`, `<b>Atrapa la estrella dorada</b>: atención selectiva (solo las doradas) y control de impulsos (congelarse en rojo y esperar).`, `<b>Attrape l'étoile d'or</b> : attention sélective (seulement les dorées) et contrôle des impulsions (s'arrêter au rouge, puis attendre).`, `<b>Pegue a estrela dourada</b>: atenção seletiva (só as douradas) e controle de impulsos (congelar no vermelho e esperar).`, `<b>抓住金星星</b>：选择性注意（只点金色的）和冲动控制（红灯时停住，然后等待）。`],
    [`<b>First, Then</b>: putting everyday routines in order, which supports transitions and multi-step directions.`, `<b>Primero, después</b>: ordenar rutinas diarias, lo que ayuda con las transiciones y a seguir instrucciones de varios pasos.`, `<b>D'abord, ensuite</b> : remettre dans l'ordre des routines du quotidien, ce qui aide pour les transitions et les consignes en plusieurs étapes.`, `<b>Primeiro, depois</b>: colocar rotinas do dia a dia em ordem, o que ajuda nas transições e em instruções de vários passos.`, `<b>先做，再做</b>：给日常步骤排顺序，帮助孩子应对转换和多步骤指令。`],
    [`<b>Squeeze &amp; Melt</b>: tensing and relaxing one body part at a time (hands, shoulders, face, tummy, toes) to notice and release tension.`, `<b>Aprieta y derrite</b>: tensar y relajar una parte del cuerpo a la vez (manos, hombros, cara, panza, dedos de los pies) para notar y soltar la tensión.`, `<b>Serre et fonds</b> : contracter puis relâcher une partie du corps à la fois (mains, épaules, visage, ventre, orteils) pour repérer et relâcher les tensions.`, `<b>Aperte e derreta</b>: contrair e relaxar uma parte do corpo de cada vez (mãos, ombros, rosto, barriga, dedos dos pés) para perceber e soltar a tensão.`, `<b>用力和融化</b>：一次让一个身体部位（手、肩膀、脸、肚子、脚趾）先用力再放松，学会察觉并释放紧张。`],
    [`<b>Copy Cat Lights</b>: working memory and turn-taking. Zib takes a turn, then the child copies the pattern.`, `<b>Luces copionas</b>: memoria de trabajo y tomar turnos. Zib juega su turno y luego el niño copia el patrón.`, `<b>Les lumières en écho</b> : mémoire de travail et chacun son tour. Zib joue d'abord, puis l'enfant reproduit la suite.`, `<b>Luzes imitadoras</b>: memória de trabalho e revezamento. O Zib joga a vez dele, depois a criança copia a sequência.`, `<b>模仿灯光</b>：工作记忆和轮流。Zib先来，然后孩子照着做一遍。`],
    [`<b>Kind Words</b>: everyday social choices such as joining a game, asking for a turn, saying sorry and saying thank you.`, `<b>Palabras amables</b>: decisiones sociales cotidianas como unirse a un juego, pedir un turno, pedir perdón y dar las gracias.`, `<b>Mots gentils</b> : des choix sociaux du quotidien comme rejoindre un jeu, demander son tour, dire pardon et dire merci.`, `<b>Palavras gentis</b>: escolhas sociais do dia a dia, como entrar numa brincadeira, pedir a vez, pedir desculpa e agradecer.`, `<b>友善的话</b>：日常社交选择，比如加入游戏、请求轮流、说对不起和说谢谢。`],
    [`<b>Time to Switch</b>: handling transitions. A visual timer warns that playtime is ending, then the child says goodbye to one activity and starts the next.`, `<b>Hora de cambiar</b>: manejar las transiciones. Un temporizador visual avisa que el tiempo de juego se acaba; luego el niño se despide de una actividad y empieza la siguiente.`, `<b>L'heure de changer</b> : gérer les transitions. Un minuteur visuel prévient que le jeu se termine, puis l'enfant dit au revoir à une activité et commence la suivante.`, `<b>Hora de trocar</b>: lidar com transições. Um cronômetro visual avisa que a brincadeira está acabando, e a criança se despede de uma atividade e começa a próxima.`, `<b>换活动时间</b>：应对转换。可视计时器提示玩耍时间快结束了，然后孩子和一个活动说再见，开始下一个。`],
    [`There is no losing, no countdown you can lose to, and no score that goes down. Wrong answers get a gentle hint. Progress is saved only in this browser.`, `No se pierde, no hay cuenta regresiva que haga perder y ningún puntaje baja. Las respuestas equivocadas reciben una pista amable. El progreso se guarda solo en este navegador.`, `On ne perd jamais, aucun compte à rebours ne fait perdre et aucun score ne baisse. Les mauvaises réponses reçoivent un indice tout doux. La progression est enregistrée seulement dans ce navigateur.`, `Ninguém perde, nenhuma contagem regressiva faz perder e nenhuma pontuação diminui. Respostas erradas recebem uma dica gentil. O progresso fica salvo só neste navegador.`, `没有输赢，没有会让你输掉的倒计时，分数也不会减少。答错时会得到温和的提示。进度只保存在这个浏览器里。`],
    [`This is a practice game, not a treatment. Your child's doctor, occupational therapist or counselor can suggest the skills that fit your child best, and you can use the same words from the game at home.`, `Este es un juego de práctica, no un tratamiento. El médico, terapeuta ocupacional o consejero de su hijo puede sugerir las habilidades que mejor le convengan, y pueden usar en casa las mismas palabras del juego.`, `Ceci est un jeu d'entraînement, pas un traitement. Le médecin, l'ergothérapeute ou le psychologue de votre enfant peut conseiller les compétences qui lui conviennent le mieux, et vous pouvez reprendre les mêmes mots du jeu à la maison.`, `Este é um jogo de prática, não um tratamento. O médico, terapeuta ocupacional ou psicólogo da sua criança pode sugerir as habilidades que mais combinam com ela, e vocês podem usar as mesmas palavras do jogo em casa.`, `这是一个练习游戏，不是治疗。孩子的医生、作业治疗师或心理咨询师可以建议最适合孩子的技能，你也可以在家里使用游戏中的说法。`],

    // ---- Balloon Breathing ----
    [`Let's fill the balloon together. Hold the button and breathe in slowly through your nose.`, `Vamos a inflar el globo juntos. Mantén presionado el botón y respira despacio por la nariz.`, `Gonflons le ballon ensemble. Garde le bouton appuyé et inspire doucement par le nez.`, `Vamos encher o balão juntos. Segure o botão e respire devagar pelo nariz.`, `我们一起把气球吹大吧。按住按钮，用鼻子慢慢吸气。`],
    [`Breathe in… 1… 2… 3… 4…`, `Inhala… 1… 2… 3… 4…`, `Inspire… 1… 2… 3… 4…`, `Inspire… 1… 2… 3… 4…`, `吸气……1……2……3……4……`],
    [`Full! Now let go and blow out slowly, like cooling soup.`, `¡Lleno! Ahora suelta y sopla despacio, como para enfriar la sopa.`, `Plein ! Maintenant lâche et souffle doucement, comme pour refroidir la soupe.`, `Cheio! Agora solte e assopre devagar, como se fosse esfriar a sopa.`, `满了！现在松开，慢慢呼气，就像在吹凉热汤。`],
    [`Almost! Keep holding until the balloon is big and round.`, `¡Casi! Sigue presionando hasta que el globo esté grande y redondo.`, `Presque ! Garde le bouton appuyé jusqu'à ce que le ballon soit gros et rond.`, `Quase! Continue segurando até o balão ficar grande e redondo.`, `差一点！继续按住，直到气球又大又圆。`],
    [`Breathe out… slooowly…`, `Exhala… despaaacio…`, `Expire… tout doucement…`, `Expire… beeem devagar…`, `呼气……慢——慢——地……`],
    [`Five big breaths! Check your body. How do you feel now?`, `¡Cinco respiraciones grandes! Revisa tu cuerpo. ¿Cómo te sientes ahora?`, `Cinq grandes respirations ! Écoute ton corps. Comment te sens-tu maintenant ?`, `Cinco respirações grandes! Preste atenção no seu corpo. Como você está se sentindo agora?`, `五次深呼吸！感受一下你的身体。你现在感觉怎么样？`],
    [`Nice! That's {n} of {g}. Hold the button for the next breath.`, `¡Muy bien! Llevas {n} de {g}. Mantén presionado el botón para la siguiente respiración.`, `Bravo ! Ça fait {n} sur {g}. Garde le bouton appuyé pour la prochaine respiration.`, `Muito bem! Já foram {n} de {g}. Segure o botão para a próxima respiração.`, `真棒！已经完成{n}次，共{g}次。按住按钮，进行下一次呼吸。`],
    [`Hold to breathe in`, `Mantén para inhalar`, `Appuie pour inspirer`, `Segure para inspirar`, `按住吸气`],
    [`Breathing in…`, `Inhalando…`, `On inspire…`, `Inspirando…`, `正在吸气……`],
    [`Let go to breathe out`, `Suelta para exhalar`, `Lâche pour expirer`, `Solte para expirar`, `松开呼气`],
    [`Breathing out…`, `Exhalando…`, `On expire…`, `Expirando…`, `正在呼气……`],
    [`Calmer! You noticed your body change. That is a super skill.`, `¡Más tranquilo! Notaste cómo cambió tu cuerpo. Esa es una súper habilidad.`, `Plus calme ! Tu as remarqué que ton corps a changé. C'est un super pouvoir.`, `Mais calmo! Você percebeu seu corpo mudar. Isso é uma superhabilidade.`, `更平静了！你注意到了身体的变化，这是一项超级本领。`],
    [`That's okay. Breathing gets stronger the more you practice.`, `Está bien. La respiración funciona mejor cuanto más practicas.`, `Ce n'est pas grave. La respiration marche de mieux en mieux avec l'entraînement.`, `Tudo bem. A respiração funciona melhor quanto mais você pratica.`, `没关系。练习得越多，呼吸的效果就越好。`],
    [`Let's shake the wiggles out: shake your hands and count to five. Then try more breaths anytime.`, `Vamos a sacudir los nervios: sacude las manos y cuenta hasta cinco. Puedes respirar más cuando quieras.`, `Secouons la bougeotte : secoue tes mains et compte jusqu'à cinq. Tu peux refaire des respirations quand tu veux.`, `Vamos sacudir a agitação: sacuda as mãos e conte até cinco. Depois, respire mais quando quiser.`, `我们把扭来扭去的感觉甩掉吧：甩甩手，数到五。之后随时都可以再做深呼吸。`],
    [`Balloon master!`, `¡Maestro del globo!`, `Champion du ballon !`, `Mestre do balão!`, `气球大师！`],
    [`😌 Calmer`, `😌 Más tranquilo`, `😌 Plus calme`, `😌 Mais calmo`, `😌 更平静了`],
    [`🙂 About the same`, `🙂 Más o menos igual`, `🙂 Pareil`, `🙂 Mais ou menos igual`, `🙂 差不多`],
    [`🌀 Still wiggly`, `🌀 Todavía inquieto`, `🌀 Encore agité`, `🌀 Ainda agitado`, `🌀 还是坐不住`],

    // ---- Feelings Faces ----
    [`Happy`, `Feliz`, `Content`, `Feliz`, `开心`],
    [`Excited`, `Emocionado`, `Enthousiaste`, `Animado`, `兴奋`],
    [`Sad`, `Triste`, `Triste`, `Triste`, `难过`],
    [`Angry`, `Enojado`, `En colère`, `Com raiva`, `生气`],
    [`Frustrated`, `Frustrado`, `Frustré`, `Frustrado`, `沮丧`],
    [`Scared`, `Asustado`, `Effrayé`, `Com medo`, `害怕`],
    [`Worried`, `Preocupado`, `Inquiet`, `Preocupado`, `担心`],
    [`Surprised`, `Sorprendido`, `Surpris`, `Surpreso`, `惊讶`],
    [`Overwhelmed`, `Abrumado`, `Débordé`, `Sobrecarregado`, `不知所措`],
    [`How does {name} feel?`, `¿Cómo se siente {name}?`, `Comment se sent {name} ?`, `Como {name} está se sentindo?`, `{name}现在是什么感觉？`],
    [`What could help {name}?`, `¿Qué podría ayudar a {name}?`, `Qu'est-ce qui pourrait aider {name} ?`, `O que poderia ajudar {name}?`, `什么能帮助{name}？`],
    [`Yes! {name} feels {feeling}.`, `¡Sí! {name} se siente {feeling}.`, `Oui ! {name} se sent {feeling}.`, `Isso! {name} está {feeling}.`, `对！{name}觉得{feeling}。`],
    [`Hmm, look again.`, `Mmm, mira otra vez.`, `Hum, regarde encore.`, `Hmm, olhe de novo.`, `嗯，再看一看。`],
    [`Feelings detective!`, `¡Detective de sentimientos!`, `Détective des émotions !`, `Detetive dos sentimentos!`, `情绪小侦探！`],
    [`You named 6 feelings and found helpful ideas for every friend.`, `Nombraste 6 sentimientos y encontraste buenas ideas para cada amigo.`, `Tu as nommé 6 émotions et trouvé de bonnes idées pour chaque ami.`, `Você deu nome a 6 sentimentos e encontrou boas ideias para cada amigo.`, `你说出了6种情绪，还为每位朋友找到了好办法。`],
    [`Pip worked hard on a tall block tower, and it fell down.`, `Pip trabajó mucho en una torre alta de bloques, y se cayó.`, `Pip a construit une grande tour de blocs, et elle est tombée.`, `Pip se esforçou muito numa torre alta de blocos, e ela caiu.`, `Pip努力搭了一座高高的积木塔，结果塔倒了。`],
    [`It is hard when something we worked on goes wrong.`, `Es difícil cuando algo en lo que trabajamos sale mal.`, `C'est dur quand quelque chose qu'on a fait avec soin ne marche pas.`, `É difícil quando algo em que trabalhamos dá errado.`, `辛辛苦苦做的东西出了问题，真的很难受。`],
    [`Look at the squished eyebrows and the wobbly mouth.`, `Mira las cejas apretadas y la boca temblorosa.`, `Regarde les sourcils froncés et la bouche toute tordue.`, `Olhe as sobrancelhas apertadas e a boca tremida.`, `看看皱起的眉毛和歪歪扭扭的嘴巴。`],
    [`Take 3 balloon breaths`, `Hacer 3 respiraciones de globo`, `Faire 3 respirations du ballon`, `Fazer 3 respirações de balão`, `做3次气球呼吸`],
    [`Yes! Slow breaths calm your body so you can try again.`, `¡Sí! Respirar despacio calma tu cuerpo para que puedas intentarlo otra vez.`, `Oui ! Respirer lentement calme ton corps pour que tu puisses réessayer.`, `Isso! Respirar devagar acalma o corpo para você tentar de novo.`, `对！慢慢呼吸能让身体平静下来，你就可以再试一次。`],
    [`Ask a friend to help rebuild`, `Pedirle a un amigo que ayude a reconstruirla`, `Demander à un ami d'aider à la reconstruire`, `Pedir a um amigo para ajudar a montar de novo`, `请朋友帮忙重新搭`],
    [`Great idea! Asking for help is a super skill.`, `¡Gran idea! Pedir ayuda es una súper habilidad.`, `Super idée ! Demander de l'aide, c'est un super pouvoir.`, `Ótima ideia! Pedir ajuda é uma superhabilidade.`, `好主意！请别人帮忙是一项超级本领。`],
    [`Kick the blocks everywhere`, `Patear los bloques por todos lados`, `Envoyer les blocs partout avec le pied`, `Chutar os blocos para todo lado`, `把积木踢得到处都是`],
    [`Hmm, that could make things bigger, and someone could get hurt. Try another idea.`, `Mmm, eso podría empeorar las cosas y alguien podría lastimarse. Prueba otra idea.`, `Hum, ça pourrait empirer les choses et quelqu'un pourrait se faire mal. Essaie une autre idée.`, `Hmm, isso poderia piorar as coisas, e alguém poderia se machucar. Tente outra ideia.`, `嗯，这样可能会让事情更糟，还可能有人受伤。换个办法试试吧。`],
    [`It's Mo's birthday party, and there is a giant cake!`, `¡Es la fiesta de cumpleaños de Mo y hay un pastel gigante!`, `C'est la fête d'anniversaire de Mo, et il y a un gâteau géant !`, `É a festa de aniversário do Mo, e tem um bolo gigante!`, `今天是Mo的生日派对，还有一个超大的蛋糕！`],
    [`Fun things can make our bodies feel bouncy.`, `Las cosas divertidas pueden hacer que nuestro cuerpo se sienta saltarín.`, `Les choses amusantes peuvent donner envie de rebondir partout.`, `Coisas divertidas podem deixar o corpo cheio de energia.`, `开心的事会让我们的身体想蹦蹦跳跳。`],
    [`Look at the huge smile and the sparkles.`, `Mira la sonrisa enorme y los destellos.`, `Regarde le grand sourire et les étincelles.`, `Olhe o sorrisão e os brilhos.`, `看看大大的笑容和闪闪的星星。`],
    [`Do 5 jumping jacks to use the bouncy energy`, `Hacer 5 saltos de tijera para usar la energía`, `Faire 5 sauts écartés pour utiliser l'énergie`, `Fazer 5 polichinelos para gastar a energia`, `做5个开合跳，把蹦蹦跳跳的能量用掉`],
    [`Yes! Moving helps bouncy energy go somewhere good.`, `¡Sí! Moverse ayuda a que la energía vaya a un buen lugar.`, `Oui ! Bouger aide l'énergie à aller au bon endroit.`, `Isso! Se mexer ajuda a energia a ir para um bom lugar.`, `对！动一动能让多余的能量有个好去处。`],
    [`Tell a friend how happy you are`, `Contarle a un amigo lo feliz que estás`, `Dire à un ami à quel point tu es content`, `Contar a um amigo como você está feliz`, `告诉朋友你有多开心`],
    [`Sharing happy feelings makes them even bigger!`, `¡Compartir los sentimientos felices los hace aún más grandes!`, `Partager sa joie la rend encore plus grande !`, `Compartilhar a alegria deixa ela ainda maior!`, `分享快乐，快乐会变得更多！`],
    [`Grab all the cake first`, `Agarrar todo el pastel primero`, `Prendre tout le gâteau en premier`, `Pegar o bolo todo primeiro`, `先把蛋糕全抢走`],
    [`Hmm, the other friends want cake too. Try another idea.`, `Mmm, los otros amigos también quieren pastel. Prueba otra idea.`, `Hum, les autres amis veulent du gâteau aussi. Essaie une autre idée.`, `Hmm, os outros amigos também querem bolo. Tente outra ideia.`, `嗯，其他朋友也想吃蛋糕。换个办法试试吧。`],
    [`At the fair, the music is super loud and the lights keep flashing.`, `En la feria, la música está súper fuerte y las luces no paran de parpadear.`, `À la fête foraine, la musique est très forte et les lumières clignotent sans arrêt.`, `Na feira, a música está muito alta e as luzes não param de piscar.`, `在游乐会上，音乐特别吵，灯光一直在闪。`],
    [`Too much noise and light can feel like too much all at once.`, `Demasiado ruido y luz pueden sentirse como demasiado a la vez.`, `Trop de bruit et de lumière, ça peut faire trop d'un coup.`, `Barulho e luz demais podem parecer coisa demais ao mesmo tempo.`, `太多的声音和光一下子涌来，会让人受不了。`],
    [`Look at the swirly eyes and the wobbly mouth.`, `Mira los ojos en espiral y la boca temblorosa.`, `Regarde les yeux en spirale et la bouche toute tordue.`, `Olhe os olhos em espiral e a boca tremida.`, `看看转圈圈的眼睛和歪歪扭扭的嘴巴。`],
    [`Put on headphones or cover ears`, `Ponerse audífonos o taparse los oídos`, `Mettre un casque ou se boucher les oreilles`, `Colocar fones ou tapar os ouvidos`, `戴上耳机或捂住耳朵`],
    [`Yes! Making things quieter helps your brain feel safe.`, `¡Sí! Bajar el ruido ayuda a que tu cerebro se sienta seguro.`, `Oui ! Quand il y a moins de bruit, ton cerveau se sent en sécurité.`, `Isso! Diminuir o barulho ajuda seu cérebro a se sentir seguro.`, `对！让周围安静一点，大脑就会觉得安全。`],
    [`Find a quiet spot for a break`, `Buscar un lugar tranquilo para descansar`, `Trouver un coin calme pour faire une pause`, `Procurar um cantinho calmo para uma pausa`, `找个安静的地方休息一下`],
    [`Great choice. A break helps your body reset.`, `Buena elección. Un descanso ayuda a tu cuerpo a recargarse.`, `Bon choix. Une pause aide ton corps à se recharger.`, `Boa escolha. Uma pausa ajuda o corpo a recarregar.`, `选得好。休息一下能让身体重新充电。`],
    [`Yell louder than the music`, `Gritar más fuerte que la música`, `Crier plus fort que la musique`, `Gritar mais alto que a música`, `比音乐喊得还大声`],
    [`Hmm, that makes everything even louder. Try another idea.`, `Mmm, eso hace que todo sea aún más ruidoso. Prueba otra idea.`, `Hum, ça rend tout encore plus bruyant. Essaie une autre idée.`, `Hmm, isso deixa tudo ainda mais barulhento. Tente outra ideia.`, `嗯，这样会让一切更吵。换个办法试试吧。`],
    [`Lu's best friend moved to a town far away.`, `La mejor amiga de Lu se mudó a un pueblo muy lejos.`, `La meilleure amie de Lu a déménagé dans une ville très loin.`, `A melhor amiga da Lu se mudou para uma cidade bem longe.`, `Lu最好的朋友搬到了很远的地方。`],
    [`Missing someone can make us feel sad, and that is okay.`, `Extrañar a alguien puede hacernos sentir tristes, y está bien.`, `Quand quelqu'un nous manque, on peut être triste, et c'est normal.`, `Sentir saudade de alguém pode deixar a gente triste, e tudo bem.`, `想念一个人会让我们难过，这没关系。`],
    [`Look at the tears and the frown.`, `Mira las lágrimas y la boca hacia abajo.`, `Regarde les larmes et la bouche à l'envers.`, `Olhe as lágrimas e a boca para baixo.`, `看看眼泪和往下弯的嘴巴。`],
    [`Talk to a grown-up about it`, `Hablar con un adulto sobre eso`, `En parler à un adulte`, `Conversar com um adulto sobre isso`, `跟大人说说这件事`],
    [`Yes! Talking about sad feelings makes them lighter.`, `¡Sí! Hablar de los sentimientos tristes los hace más ligeros.`, `Oui ! Parler de sa tristesse la rend plus légère.`, `Isso! Falar sobre a tristeza deixa ela mais leve.`, `对！把难过说出来，心里会轻松一些。`],
    [`Draw a picture to send her friend`, `Hacer un dibujo para enviárselo a su amiga`, `Faire un dessin pour son amie`, `Fazer um desenho para mandar para a amiga`, `画一幅画寄给朋友`],
    [`What a kind idea. Friends can stay friends from far away.`, `Qué idea tan bonita. Los amigos pueden seguir siendo amigos desde lejos.`, `Quelle gentille idée. On peut rester amis même de loin.`, `Que ideia gentil. Amigos continuam amigos mesmo de longe.`, `真是个贴心的主意。就算离得很远，朋友也还是朋友。`],
    [`Hide and never tell anyone`, `Esconderse y no contárselo a nadie`, `Se cacher et ne le dire à personne`, `Se esconder e não contar para ninguém`, `躲起来，谁也不告诉`],
    [`Keeping big feelings inside can make them heavier. Try another idea.`, `Guardar los sentimientos grandes puede hacerlos más pesados. Prueba otra idea.`, `Garder les grosses émotions pour soi peut les rendre plus lourdes. Essaie une autre idée.`, `Guardar sentimentos grandes pode deixá-los mais pesados. Tente outra ideia.`, `把大大的情绪藏在心里，会让它变得更沉重。换个办法试试吧。`],
    [`Someone cut in front of Tika in line for the slide.`, `Alguien se metió delante de Tika en la fila del tobogán.`, `Quelqu'un est passé devant Tika dans la file du toboggan.`, `Alguém furou a fila do escorregador na frente da Tika.`, `排队玩滑梯时，有人插到了Tika前面。`],
    [`It feels unfair when someone takes our turn.`, `Se siente injusto cuando alguien toma nuestro turno.`, `C'est injuste quand quelqu'un prend notre tour.`, `Parece injusto quando alguém pega a nossa vez.`, `有人抢了我们的位置，会觉得不公平。`],
    [`Look at the eyebrows pointing down and the steam!`, `¡Mira las cejas hacia abajo y el vapor!`, `Regarde les sourcils vers le bas et la fumée !`, `Olhe as sobrancelhas para baixo e a fumaça!`, `看看往下压的眉毛，还有冒出来的热气！`],
    [`Say "Excuse me, it's my turn"`, `Decir “Perdón, es mi turno”`, `Dire « Pardon, c'est mon tour »`, `Dizer “Com licença, é a minha vez”`, `说“不好意思，轮到我了”`],
    [`Yes! Using calm words is strong and brave.`, `¡Sí! Usar palabras tranquilas es de valientes.`, `Oui ! Utiliser des mots calmes, c'est fort et courageux.`, `Isso! Usar palavras calmas é forte e corajoso.`, `对！用平静的话来说，又勇敢又厉害。`],
    [`Tell a grown-up what happened`, `Contarle a un adulto lo que pasó`, `Raconter à un adulte ce qui s'est passé`, `Contar para um adulto o que aconteceu`, `告诉大人发生了什么`],
    [`Good thinking. Grown-ups can help make it fair.`, `Bien pensado. Los adultos pueden ayudar a que sea justo.`, `Bien pensé. Les adultes peuvent aider à rendre ça juste.`, `Boa ideia. Os adultos podem ajudar a deixar tudo justo.`, `想得好。大人可以帮忙让事情变公平。`],
    [`Push them out of the way`, `Empujarlo para quitarlo del camino`, `Le pousser pour passer`, `Empurrar para tirar da frente`, `把他推开`],
    [`Pushing could hurt someone. Try another idea.`, `Empujar podría lastimar a alguien. Prueba otra idea.`, `Pousser pourrait blesser quelqu'un. Essaie une autre idée.`, `Empurrar pode machucar alguém. Tente outra ideia.`, `推人可能会让别人受伤。换个办法试试吧。`],
    [`Tomorrow Fizz starts at a brand new school.`, `Mañana Fizz empieza en una escuela nueva.`, `Demain, Fizz commence dans une toute nouvelle école.`, `Amanhã o Fizz começa numa escola nova.`, `明天Fizz要去一所全新的学校上学了。`],
    [`New things can make our tummies feel wobbly.`, `Las cosas nuevas pueden hacer que sintamos mariposas en la panza.`, `Les nouveautés peuvent nous donner des papillons dans le ventre.`, `Coisas novas podem dar um frio na barriga.`, `新的事情会让我们肚子里七上八下的。`],
    [`Look at the eyebrows going up and the little sweat drop.`, `Mira las cejas hacia arriba y la gotita de sudor.`, `Regarde les sourcils relevés et la petite goutte de sueur.`, `Olhe as sobrancelhas para cima e a gotinha de suor.`, `看看往上翘的眉毛和小小的汗珠。`],
    [`Ask what the first day will be like`, `Preguntar cómo será el primer día`, `Demander comment sera le premier jour`, `Perguntar como vai ser o primeiro dia`, `问问第一天会是什么样子`],
    [`Yes! Knowing what will happen makes new things less scary.`, `¡Sí! Saber lo que va a pasar hace que lo nuevo dé menos miedo.`, `Oui ! Savoir ce qui va se passer rend les nouveautés moins effrayantes.`, `Isso! Saber o que vai acontecer deixa as coisas novas menos assustadoras.`, `对！知道会发生什么，新事情就没那么可怕了。`],
    [`Make a plan with a grown-up`, `Hacer un plan con un adulto`, `Faire un plan avec un adulte`, `Fazer um plano com um adulto`, `和大人一起做个计划`],
    [`A plan is like a map. Great idea!`, `Un plan es como un mapa. ¡Gran idea!`, `Un plan, c'est comme une carte. Super idée !`, `Um plano é como um mapa. Ótima ideia!`, `计划就像一张地图。好主意！`],
    [`Stay up all night thinking about it`, `Quedarse despierto toda la noche pensando en eso`, `Rester éveillé toute la nuit à y penser`, `Ficar acordado a noite toda pensando nisso`, `整晚不睡一直想这件事`],
    [`Our brains need sleep to feel brave. Try another idea.`, `Nuestro cerebro necesita dormir para sentirse valiente. Prueba otra idea.`, `Notre cerveau a besoin de sommeil pour être courageux. Essaie une autre idée.`, `Nosso cérebro precisa dormir para se sentir corajoso. Tente outra ideia.`, `大脑需要睡觉才能变勇敢。换个办法试试吧。`],
    [`Rumble opened a box, and a toy jumped out!`, `¡Rumble abrió una caja y salió un juguete saltando!`, `Rumble a ouvert une boîte, et un jouet a sauté dehors !`, `Rumble abriu uma caixa, e um brinquedo pulou para fora!`, `Rumble打开一个盒子，一个玩具跳了出来！`],
    [`Things we don't expect can make us jump.`, `Las cosas que no esperamos pueden hacernos saltar.`, `Les choses qu'on n'attend pas peuvent nous faire sursauter.`, `Coisas que a gente não espera podem dar um susto.`, `意想不到的事会让我们吓一跳。`],
    [`Look at the round mouth and the eyebrows way up high.`, `Mira la boca redonda y las cejas muy arriba.`, `Regarde la bouche ronde et les sourcils tout en haut.`, `Olhe a boca redonda e as sobrancelhas lá em cima.`, `看看圆圆的嘴巴和高高扬起的眉毛。`],
    [`Take a breath and look again`, `Respirar y mirar otra vez`, `Respirer et regarder encore`, `Respirar e olhar de novo`, `深呼吸，再看一看`],
    [`Yes! A breath helps your body catch up.`, `¡Sí! Respirar ayuda a que tu cuerpo se calme.`, `Oui ! Une respiration aide ton corps à se remettre.`, `Isso! Respirar ajuda o corpo a se acalmar.`, `对！深呼吸能让身体缓过来。`],
    [`Laugh and show a friend`, `Reírse y mostrárselo a un amigo`, `Rire et le montrer à un ami`, `Rir e mostrar para um amigo`, `笑一笑，拿给朋友看`],
    [`Surprises can be fun to share!`, `¡Las sorpresas pueden ser divertidas para compartir!`, `Les surprises, c'est drôle à partager !`, `Surpresas podem ser divertidas de compartilhar!`, `惊喜分享起来很有趣！`],
    [`Throw the box across the room`, `Lanzar la caja al otro lado del cuarto`, `Lancer la boîte à travers la pièce`, `Jogar a caixa do outro lado do quarto`, `把盒子扔到房间另一头`],
    [`Hmm, something could break. Try another idea.`, `Mmm, algo podría romperse. Prueba otra idea.`, `Hum, quelque chose pourrait se casser. Essaie une autre idée.`, `Hmm, alguma coisa pode quebrar. Tente outra ideia.`, `嗯，东西可能会摔坏。换个办法试试吧。`],
    [`Nori heard loud thunder in the middle of the night.`, `Nori oyó un trueno fuerte en medio de la noche.`, `Nori a entendu un gros coup de tonnerre au milieu de la nuit.`, `Nori ouviu um trovão forte no meio da noite.`, `Nori半夜听到了很响的雷声。`],
    [`Loud sounds in the dark can feel scary.`, `Los ruidos fuertes en la oscuridad pueden dar miedo.`, `Les bruits forts dans le noir peuvent faire peur.`, `Barulhos altos no escuro podem dar medo.`, `黑暗中的巨响会让人害怕。`],
    [`Look at the tiny pupils, the round mouth and the sweat drop.`, `Mira las pupilas pequeñitas, la boca redonda y la gota de sudor.`, `Regarde les toutes petites pupilles, la bouche ronde et la goutte de sueur.`, `Olhe as pupilas pequenininhas, a boca redonda e a gota de suor.`, `看看小小的瞳孔、圆圆的嘴巴和汗珠。`],
    [`Hug a favorite stuffy`, `Abrazar su peluche favorito`, `Faire un câlin à sa peluche préférée`, `Abraçar o bichinho de pelúcia favorito`, `抱抱最喜欢的毛绒玩具`],
    [`Yes! Cozy things help our bodies feel safe.`, `¡Sí! Las cosas suavecitas ayudan a que el cuerpo se sienta seguro.`, `Oui ! Les choses douces aident notre corps à se sentir en sécurité.`, `Isso! Coisas aconchegantes ajudam o corpo a se sentir seguro.`, `对！软软暖暖的东西能让身体觉得安全。`],
    [`Go get a grown-up`, `Ir a buscar a un adulto`, `Aller chercher un adulte`, `Ir chamar um adulto`, `去找大人`],
    [`Great idea. Grown-ups help us feel safe.`, `Gran idea. Los adultos nos ayudan a sentirnos seguros.`, `Super idée. Les adultes nous aident à nous sentir en sécurité.`, `Ótima ideia. Os adultos ajudam a gente a se sentir seguro.`, `好主意。大人能帮我们感到安全。`],
    [`Hide alone in the closet`, `Esconderse solo en el clóset`, `Se cacher tout seul dans le placard`, `Se esconder sozinho no armário`, `一个人躲进衣柜里`],
    [`Being alone can make scared feelings bigger. Try another idea.`, `Estar solo puede hacer que el miedo crezca. Prueba otra idea.`, `Être tout seul peut rendre la peur plus grande. Essaie une autre idée.`, `Ficar sozinho pode deixar o medo maior. Tente outra ideia.`, `一个人待着会让害怕变得更大。换个办法试试吧。`],

    // ---- Gold Star Catch ----
    [`Tap only the gold stars. If the light turns red, freeze and wait!`, `Toca solo las estrellas doradas. ¡Si la luz se pone roja, congélate y espera!`, `Touche seulement les étoiles dorées. Si la lumière devient rouge, ne bouge plus et attends !`, `Toque só nas estrelas douradas. Se a luz ficar vermelha, congele e espere!`, `只点金色的星星。如果灯变红了，就不要动，等一等！`],
    [`Freeze!`, `¡Congélate!`, `Stop !`, `Congela!`, `停！`],
    [`Go!`, `¡Ya!`, `Vas-y !`, `Vai!`, `走！`],
    [`Gold stars:`, `Estrellas doradas:`, `Étoiles dorées :`, `Estrelas douradas:`, `金色星星：`],
    [`Red means freeze. Hands still… wait for green.`, `Rojo significa congelarse. Manos quietas… espera el verde.`, `Rouge veut dire stop. Mains immobiles… attends le vert.`, `Vermelho quer dizer congelar. Mãos paradas… espere o verde.`, `红灯就是不要动。手别动……等绿灯。`],
    [`You caught {g} gold stars and froze on red {n} times.`, `Atrapaste {g} estrellas doradas y te congelaste en rojo {n} veces.`, `Tu as attrapé {g} étoiles dorées et tu t'es arrêté au rouge {n} fois.`, `Você pegou {g} estrelas douradas e congelou no vermelho {n} vezes.`, `你抓到了{g}颗金色星星，还在红灯时停住了{n}次。`],
    [`You caught {g} gold stars and froze on red 1 time.`, `Atrapaste {g} estrellas doradas y te congelaste en rojo 1 vez.`, `Tu as attrapé {g} étoiles dorées et tu t'es arrêté au rouge 1 fois.`, `Você pegou {g} estrelas douradas e congelou no vermelho 1 vez.`, `你抓到了{g}颗金色星星，还在红灯时停住了1次。`],
    [`Super focus!`, `¡Súper concentración!`, `Super concentration !`, `Superfoco!`, `超级专注！`],
    [`{n} gold stars! Keep looking carefully.`, `¡{n} estrellas doradas! Sigue mirando con atención.`, `{n} étoiles dorées ! Continue à bien regarder.`, `{n} estrelas douradas! Continue olhando com atenção.`, `{n}颗金色星星！继续仔细看。`],
    [`That one is {color}. Stop and look for gold!`, `Esa es {color}. ¡Para y busca la dorada!`, `Celle-là est {color}. Arrête-toi et cherche la dorée !`, `Essa é {color}. Pare e procure a dourada!`, `那颗是{color}的。停一停，找找金色的！`],
    [`pink`, `rosada`, `rose`, `rosa`, `粉色`],
    [`blue`, `azul`, `bleue`, `azul`, `蓝色`],
    [`green`, `verde`, `verte`, `verde`, `绿色`],
    [`purple`, `morada`, `violette`, `roxa`, `紫色`],
    [`Freeze! Wait for the green light.`, `¡Congélate! Espera la luz verde.`, `Stop ! Attends la lumière verte.`, `Congela! Espere a luz verde.`, `停！等绿灯。`],
    [`Great waiting! Green light, go!`, `¡Muy bien esperado! Luz verde, ¡ya!`, `Bravo, tu as bien attendu ! Feu vert, vas-y !`, `Que espera incrível! Luz verde, vai!`, `等得真好！绿灯，出发！`],
    [`Green light. Go!`, `Luz verde. ¡Ya!`, `Feu vert. Vas-y !`, `Luz verde. Vai!`, `绿灯。出发！`],

    // ---- First, Then ----
    [`Wash your hands`, `Lávate las manos`, `Lave-toi les mains`, `Lave as mãos`, `洗手`],
    [`wash our hands`, `lavarnos las manos`, `nous laver les mains`, `lavar as mãos`, `洗手`],
    [`Turn on the water`, `Abre el agua`, `Ouvre l'eau`, `Abra a torneira`, `打开水龙头`],
    [`Add some soap`, `Pon un poco de jabón`, `Mets du savon`, `Coloque sabonete`, `抹上肥皂`],
    [`Scrub while you sing`, `Frota mientras cantas`, `Frotte en chantant`, `Esfregue enquanto canta`, `边唱歌边搓手`],
    [`Rinse the bubbles off`, `Enjuaga la espuma`, `Rince la mousse`, `Enxágue a espuma`, `冲掉泡泡`],
    [`Dry your hands`, `Sécate las manos`, `Sèche-toi les mains`, `Seque as mãos`, `擦干双手`],
    [`Brush your teeth`, `Cepíllate los dientes`, `Brosse-toi les dents`, `Escove os dentes`, `刷牙`],
    [`brush our teeth`, `cepillarnos los dientes`, `nous brosser les dents`, `escovar os dentes`, `刷牙`],
    [`Put toothpaste on the brush`, `Pon pasta en el cepillo`, `Mets du dentifrice sur la brosse`, `Coloque pasta na escova`, `把牙膏挤在牙刷上`],
    [`Brush the top and bottom`, `Cepilla arriba y abajo`, `Brosse en haut et en bas`, `Escove em cima e embaixo`, `刷上面和下面`],
    [`Spit in the sink`, `Escupe en el lavabo`, `Crache dans le lavabo`, `Cuspa na pia`, `吐到水池里`],
    [`Rinse the brush`, `Enjuaga el cepillo`, `Rince la brosse`, `Enxágue a escova`, `冲洗牙刷`],
    [`Get ready for bed`, `Prepárate para dormir`, `Prépare-toi pour dormir`, `Prepare-se para dormir`, `准备睡觉`],
    [`get ready for bed`, `prepararnos para dormir`, `nous préparer pour dormir`, `nos preparar para dormir`, `准备睡觉`],
    [`Take a bath`, `Báñate`, `Prends ton bain`, `Tome banho`, `洗澡`],
    [`Put on pajamas`, `Ponte la pijama`, `Mets ton pyjama`, `Vista o pijama`, `穿上睡衣`],
    [`Read a story`, `Lee un cuento`, `Lis une histoire`, `Leia uma história`, `读一个故事`],
    [`Lights off, sleepy time`, `Apaga la luz, a dormir`, `Lumière éteinte, dodo`, `Luz apagada, hora de dormir`, `关灯，睡觉啦`],
    [`Plant a seed`, `Planta una semilla`, `Plante une graine`, `Plante uma semente`, `种一颗种子`],
    [`plant a seed`, `plantar una semilla`, `planter une graine`, `plantar uma semente`, `种一颗种子`],
    [`Dig a little hole`, `Haz un hoyito`, `Creuse un petit trou`, `Cave um buraquinho`, `挖一个小坑`],
    [`Drop in the seed`, `Echa la semilla`, `Mets la graine`, `Coloque a semente`, `放进种子`],
    [`Cover it with soil`, `Cúbrela con tierra`, `Recouvre-la de terre`, `Cubra com terra`, `盖上泥土`],
    [`Give it water`, `Riégala`, `Arrose-la`, `Regue`, `浇水`],
    [`Get dressed`, `Vístete`, `Habille-toi`, `Vista-se`, `穿衣服`],
    [`get dressed`, `vestirnos`, `nous habiller`, `nos vestir`, `穿衣服`],
    [`Put on underwear`, `Ponte la ropa interior`, `Mets ta culotte`, `Vista a roupa de baixo`, `穿上内裤`],
    [`Put on pants`, `Ponte los pantalones`, `Mets ton pantalon`, `Vista a calça`, `穿上裤子`],
    [`Put on socks`, `Ponte los calcetines`, `Mets tes chaussettes`, `Calce as meias`, `穿上袜子`],
    [`Put on shoes`, `Ponte los zapatos`, `Mets tes chaussures`, `Calce os sapatos`, `穿上鞋子`],
    [`First`, `Primero`, `D'abord`, `Primeiro`, `首先`],
    [`Next`, `Luego`, `Ensuite`, `Em seguida`, `接着`],
    [`Then`, `Después`, `Puis`, `Depois`, `然后`],
    [`After that`, `Más tarde`, `Après`, `Mais tarde`, `之后`],
    [`Last`, `Al final`, `Enfin`, `Por último`, `最后`],
    [`Mission: {title}. Tap the steps in the right order.`, `Misión: {title}. Toca los pasos en el orden correcto.`, `Mission : {title}. Touche les étapes dans le bon ordre.`, `Missão: {title}. Toque nos passos na ordem certa.`, `任务：{title}。按正确的顺序点击步骤。`],
    [`Mission {i} of {n}`, `Misión {i} de {n}`, `Mission {i} sur {n}`, `Missão {i} de {n}`, `第{i}个任务，共{n}个`],
    [`Let's {goal}! What do we do first?`, `¡Vamos a {goal}! ¿Qué hacemos primero?`, `Allons {goal} ! Que fait-on en premier ?`, `Vamos {goal}! O que fazemos primeiro?`, `我们来{goal}吧！第一步做什么？`],
    [`You did it! First: {a}. Last: {b}.`, `¡Lo lograste! Primero: {a}. Al final: {b}.`, `Tu as réussi ! D'abord : {a}. Enfin : {b}.`, `Você conseguiu! Primeiro: {a}. Por último: {b}.`, `你做到了！首先：{a}。最后：{b}。`],
    [`Great! What comes last?`, `¡Genial! ¿Qué va al final?`, `Génial ! Que vient en dernier ?`, `Ótimo! O que vem por último?`, `太好了！最后一步是什么？`],
    [`Great! What comes next?`, `¡Genial! ¿Qué sigue?`, `Génial ! Que vient ensuite ?`, `Ótimo! O que vem depois?`, `太好了！接下来是什么？`],
    [`Next mission →`, `Siguiente misión →`, `Mission suivante →`, `Próxima missão →`, `下一个任务 →`],
    [`Not yet! Think about what we do first.`, `¡Todavía no! Piensa qué hacemos primero.`, `Pas encore ! Réfléchis à ce qu'on fait en premier.`, `Ainda não! Pense no que fazemos primeiro.`, `还没到哦！想一想第一步要做什么。`],
    [`Not yet. We just did: {step}. What comes after that?`, `Todavía no. Acabamos de hacer: {step}. ¿Qué sigue después?`, `Pas encore. On vient de faire : {step}. Qu'est-ce qui vient après ?`, `Ainda não. A gente acabou de fazer: {step}. O que vem depois?`, `还没到哦。我们刚做完：{step}。接下来是什么？`],
    [`Mission complete!`, `¡Misión cumplida!`, `Mission accomplie !`, `Missão cumprida!`, `任务完成！`],
    [`You put 3 everyday routines in order.`, `Pusiste 3 rutinas diarias en orden.`, `Tu as remis 3 routines du quotidien dans l'ordre.`, `Você colocou 3 rotinas do dia a dia em ordem.`, `你把3个日常步骤排好了顺序。`],

    // ---- Squeeze & Melt ----
    [`Squeeze your hands into tight fists, like squeezing lemons!`, `¡Aprieta las manos en puños bien fuertes, como si exprimieras limones!`, `Serre tes mains en poings bien fort, comme pour presser des citrons !`, `Aperte as mãos bem forte, como se espremesse limões!`, `用力握紧拳头，就像在挤柠檬！`],
    [`Let go… let your fingers flop like noodles.`, `Suelta… deja que tus dedos queden flojitos como fideos.`, `Lâche… laisse tes doigts tout mous comme des nouilles.`, `Solte… deixe os dedos moles como macarrão.`, `松开……让手指软得像面条一样。`],
    [`Lift your shoulders up to your ears, like a turtle hiding!`, `¡Sube los hombros hasta las orejas, como una tortuga escondiéndose!`, `Monte tes épaules jusqu'à tes oreilles, comme une tortue qui se cache !`, `Levante os ombros até as orelhas, como uma tartaruga se escondendo!`, `把肩膀耸到耳朵边，就像乌龟缩起来！`],
    [`Drop them down… melt like ice cream.`, `Bájalos… derrítete como un helado.`, `Laisse-les tomber… fonds comme une glace.`, `Abaixe… derreta como sorvete.`, `放下来……像冰淇淋一样融化。`],
    [`Scrunch up your face like you smelled stinky socks!`, `¡Arruga la cara como si olieras calcetines apestosos!`, `Plisse ton visage comme si tu sentais des chaussettes qui puent !`, `Franza o rosto como se sentisse cheiro de meia fedida!`, `皱起整张脸，就像闻到了臭袜子！`],
    [`Let your face go soft and smooth.`, `Deja que tu cara se ponga suave y relajada.`, `Laisse ton visage devenir tout doux et lisse.`, `Deixe o rosto ficar macio e relaxado.`, `让脸变得软软的、平平的。`],
    [`Make your tummy hard like a rock!`, `¡Pon la panza dura como una piedra!`, `Rends ton ventre dur comme un caillou !`, `Deixe a barriga dura como uma pedra!`, `把肚子绷得像石头一样硬！`],
    [`Let it go soft and squishy, like a pillow.`, `Déjala suave y blandita, como una almohada.`, `Laisse-le devenir tout mou, comme un oreiller.`, `Deixe ela mole e fofinha, como um travesseiro.`, `让它变得软软的，像枕头一样。`],
    [`Curl your toes tight, like a bird holding a branch!`, `¡Encoge los dedos de los pies, como un pájaro agarrado a una rama!`, `Recroqueville tes orteils, comme un oiseau qui tient une branche !`, `Encolha os dedos dos pés, como um passarinho segurando um galho!`, `用力蜷起脚趾，就像小鸟抓着树枝！`],
    [`Let your toes go loose and wiggly.`, `Deja los dedos de los pies sueltos y relajados.`, `Laisse tes orteils tout détendus et gigoteurs.`, `Deixe os dedos dos pés soltinhos.`, `让脚趾放松，轻轻动一动。`],
    [`Hold the button while you squeeze.`, `Mantén presionado el botón mientras aprietas.`, `Garde le bouton appuyé pendant que tu serres.`, `Segure o botão enquanto aperta.`, `用力的时候按住按钮。`],
    [`Squeeeeeze… now let go!`, `¡Apriiieta… ahora suelta!`, `Seeeerre… maintenant lâche !`, `Apeeerta… agora solta!`, `用——力——……现在松开！`],
    [`Keep squeezing until the bar is full!`, `¡Sigue apretando hasta que la barra se llene!`, `Continue à serrer jusqu'à ce que la barre soit pleine !`, `Continue apertando até a barra encher!`, `继续用力，直到进度条满了！`],
    [`Hold to squeeze`, `Mantén para apretar`, `Appuie pour serrer`, `Segure para apertar`, `按住用力`],
    [`Squeezing…`, `Apretando…`, `On serre…`, `Apertando…`, `用力中……`],
    [`Let go to melt`, `Suelta para derretirte`, `Lâche pour fondre`, `Solte para derreter`, `松开来融化`],
    [`Melting…`, `Derritiéndote…`, `On fond…`, `Derretendo…`, `融化中……`],
    [`Melty master!`, `¡Maestro del derretido!`, `Champion de la fonte !`, `Mestre do derretimento!`, `融化大师！`],
    [`You squeezed and relaxed 5 body parts. Your body knows how to let go of tight feelings.`, `Apretaste y relajaste 5 partes del cuerpo. Tu cuerpo sabe soltar la tensión.`, `Tu as serré et relâché 5 parties du corps. Ton corps sait laisser partir les tensions.`, `Você apertou e relaxou 5 partes do corpo. Seu corpo sabe soltar a tensão.`, `你让身体的5个部位用力又放松。你的身体知道怎样放下紧绷的感觉。`],

    // ---- Copy Cat Lights ----
    [`Round {i} of {n}`, `Ronda {i} de {n}`, `Manche {i} sur {n}`, `Rodada {i} de {n}`, `第{i}轮，共{n}轮`],
    [`Zib's turn: watch!`, `Turno de Zib: ¡mira!`, `Au tour de Zib : regarde !`, `Vez do Zib: olhe!`, `轮到Zib：看好啦！`],
    [`My turn! Watch the lights.`, `¡Mi turno! Mira las luces.`, `À moi ! Regarde les lumières.`, `Minha vez! Olhe as luzes.`, `轮到我啦！看这些灯。`],
    [`Your turn!`, `¡Tu turno!`, `À toi !`, `Sua vez!`, `轮到你了！`],
    [`Your turn! Tap them in the same order.`, `¡Tu turno! Tócalas en el mismo orden.`, `À toi ! Touche-les dans le même ordre.`, `Sua vez! Toque na mesma ordem.`, `轮到你了！按同样的顺序点一点。`],
    [`You got it!`, `¡Lo tienes!`, `Bravo !`, `Acertou!`, `答对了！`],
    [`You remembered it! Great turn-taking.`, `¡Lo recordaste! Muy bien esperando tu turno.`, `Tu t'en es souvenu ! Bravo, tu as bien attendu ton tour.`, `Você lembrou! Muito bem esperando a sua vez.`, `你记住了！轮流做得真好。`],
    [`Let's watch again`, `Miremos otra vez`, `Regardons encore`, `Vamos olhar de novo`, `我们再看一遍`],
    [`Oops, that's okay! Let's watch it again.`, `¡Ups, no pasa nada! Mirémoslo otra vez.`, `Oups, ce n'est pas grave ! Regardons encore une fois.`, `Ops, tudo bem! Vamos olhar de novo.`, `哎呀，没关系！我们再看一遍。`],
    [`Copy cat champ!`, `¡Campeón de copiar!`, `Champion de l'imitation !`, `Campeão da imitação!`, `模仿小冠军！`],
    [`You watched, waited for your turn, and copied 6 light patterns.`, `Miraste, esperaste tu turno y copiaste 6 patrones de luces.`, `Tu as regardé, attendu ton tour et copié 6 suites de lumières.`, `Você olhou, esperou a sua vez e copiou 6 sequências de luzes.`, `你认真看、等待轮到自己，还模仿了6组灯光。`],
    [`Pink heart`, `Corazón rosado`, `Cœur rose`, `Coração rosa`, `粉色爱心`],
    [`Yellow star`, `Estrella amarilla`, `Étoile jaune`, `Estrela amarela`, `黄色星星`],
    [`Blue moon`, `Luna azul`, `Lune bleue`, `Lua azul`, `蓝色月亮`],
    [`Green flower`, `Flor verde`, `Fleur verte`, `Flor verde`, `绿色花朵`],

    // ---- Kind Words ----
    [`What could you say or do?`, `¿Qué podrías decir o hacer?`, `Que pourrais-tu dire ou faire ?`, `O que você poderia dizer ou fazer?`, `你可以说什么或做什么？`],
    [`Kindness star!`, `¡Estrella de la amabilidad!`, `Étoile de la gentillesse !`, `Estrela da gentileza!`, `友善之星！`],
    [`You found kind words for 6 friends.`, `Encontraste palabras amables para 6 amigos.`, `Tu as trouvé des mots gentils pour 6 amis.`, `Você encontrou palavras gentis para 6 amigos.`, `你为6位朋友找到了友善的话。`],
    [`Mo walks over and asks, "Can I play too?"`, `Mo se acerca y pregunta: “¿Puedo jugar yo también?”`, `Mo s'approche et demande : « Je peux jouer aussi ? »`, `Mo chega perto e pergunta: “Posso brincar também?”`, `Mo走过来问：“我也可以一起玩吗？”`],
    [`"Sure, you can play with us!"`, `“¡Claro, puedes jugar con nosotros!”`, `« Bien sûr, tu peux jouer avec nous ! »`, `“Claro, pode brincar com a gente!”`, `“当然，你可以和我们一起玩！”`],
    [`Yes! Now Mo feels welcome.`, `¡Sí! Ahora Mo se siente bienvenido.`, `Oui ! Maintenant Mo se sent le bienvenu.`, `Isso! Agora o Mo se sente bem-vindo.`, `对！现在Mo觉得自己很受欢迎。`],
    [`"No, go away."`, `“No, vete.”`, `« Non, va-t'en. »`, `“Não, vai embora.”`, `“不行，走开。”`],
    [`Hmm, that could hurt Mo's feelings. Try another idea.`, `Mmm, eso podría herir los sentimientos de Mo. Prueba otra idea.`, `Hum, ça pourrait faire de la peine à Mo. Essaie une autre idée.`, `Hmm, isso pode magoar o Mo. Tente outra ideia.`, `嗯，这样可能会让Mo伤心。换个办法试试吧。`],
    [`Pretend you didn't hear`, `Hacer como que no oíste`, `Faire semblant de ne pas entendre`, `Fingir que não ouviu`, `假装没听见`],
    [`Ignoring can make a friend feel invisible. Try another idea.`, `Ignorar puede hacer que un amigo se sienta invisible. Prueba otra idea.`, `Ignorer quelqu'un peut le faire se sentir invisible. Essaie une autre idée.`, `Ignorar pode fazer um amigo se sentir invisível. Tente outra ideia.`, `不理别人会让朋友觉得自己像隐形了一样。换个办法试试吧。`],
    [`You bumped into Lu by accident, and her books fell down.`, `Chocaste con Lu sin querer y se le cayeron los libros.`, `Tu as bousculé Lu sans faire exprès, et ses livres sont tombés.`, `Você esbarrou na Lu sem querer, e os livros dela caíram.`, `你不小心撞到了Lu，她的书掉了一地。`],
    [`"Sorry! Let me help you pick them up."`, `“¡Perdón! Déjame ayudarte a recogerlos.”`, `« Pardon ! Je vais t'aider à les ramasser. »`, `“Desculpa! Deixa eu te ajudar a pegar.”`, `“对不起！我来帮你捡起来。”`],
    [`Yes! Saying sorry and helping fixes things.`, `¡Sí! Pedir perdón y ayudar arregla las cosas.`, `Oui ! Dire pardon et aider, ça répare les choses.`, `Isso! Pedir desculpa e ajudar resolve as coisas.`, `对！道歉再帮忙，事情就解决了。`],
    [`"Not my fault!"`, `“¡No fue mi culpa!”`, `« Ce n'est pas ma faute ! »`, `“Não foi culpa minha!”`, `“不是我的错！”`],
    [`Even accidents need a sorry. Try another idea.`, `Hasta los accidentes necesitan un perdón. Prueba otra idea.`, `Même un accident mérite un pardon. Essaie une autre idée.`, `Até acidentes pedem um desculpa. Tente outra ideia.`, `就算是不小心，也要说声对不起。换个办法试试吧。`],
    [`Laugh and walk away`, `Reírse e irse`, `Rire et partir`, `Rir e ir embora`, `笑一笑就走开`],
    [`Hmm, that could make Lu feel worse. Try another idea.`, `Mmm, eso podría hacer que Lu se sienta peor. Prueba otra idea.`, `Hum, Lu pourrait se sentir encore plus mal. Essaie une autre idée.`, `Hmm, isso pode deixar a Lu se sentindo pior. Tente outra ideia.`, `嗯，这样可能会让Lu更难过。换个办法试试吧。`],
    [`Pip is using the red crayon, and you want a turn.`, `Pip está usando el crayón rojo y tú quieres un turno.`, `Pip utilise le crayon rouge, et tu le veux aussi.`, `Pip está usando o giz de cera vermelho, e você quer usar também.`, `Pip正在用红色蜡笔，你也想用。`],
    [`"Can I use the red crayon when you're done?"`, `“¿Puedo usar el crayón rojo cuando termines?”`, `« Je peux avoir le crayon rouge quand tu as fini ? »`, `“Posso usar o giz vermelho quando você terminar?”`, `“你用完以后，我可以用红色蜡笔吗？”`],
    [`Yes! Asking and waiting is fair for everyone.`, `¡Sí! Pedir y esperar es justo para todos.`, `Oui ! Demander et attendre, c'est juste pour tout le monde.`, `Isso! Pedir e esperar é justo para todo mundo.`, `对！先问再等，对大家都公平。`],
    [`Grab it out of Pip's hand`, `Quitárselo de la mano a Pip`, `Le prendre des mains de Pip`, `Tirar da mão do Pip`, `从Pip手里抢过来`],
    [`Grabbing can start a fight. Try another idea.`, `Quitar las cosas puede empezar una pelea. Prueba otra idea.`, `Arracher, ça peut commencer une dispute. Essaie une autre idée.`, `Tomar da mão pode começar uma briga. Tente outra ideia.`, `抢东西可能会吵起来。换个办法试试吧。`],
    [`Yell "GIVE IT!"`, `Gritar “¡DÁMELO!”`, `Crier « DONNE-LE ! »`, `Gritar “ME DÁ!”`, `大喊“给我！”`],
    [`Yelling can scare friends. Try another idea.`, `Gritar puede asustar a los amigos. Prueba otra idea.`, `Crier peut faire peur aux amis. Essaie une autre idée.`, `Gritar pode assustar os amigos. Tente outra ideia.`, `大喊大叫会吓到朋友。换个办法试试吧。`],
    [`Tika shows you a picture she drew.`, `Tika te muestra un dibujo que hizo.`, `Tika te montre un dessin qu'elle a fait.`, `A Tika te mostra um desenho que ela fez.`, `Tika给你看她画的一幅画。`],
    [`"Cool! I like the colors."`, `“¡Genial! Me gustan los colores.”`, `« Trop bien ! J'aime les couleurs. »`, `“Que legal! Gostei das cores.”`, `“好酷！我喜欢这些颜色。”`],
    [`Yes! Kind words make friends glow.`, `¡Sí! Las palabras amables hacen brillar a los amigos.`, `Oui ! Les mots gentils font briller les amis.`, `Isso! Palavras gentis fazem os amigos brilharem.`, `对！友善的话会让朋友心里亮堂堂的。`],
    [`"That's ugly."`, `“Está feo.”`, `« C'est moche. »`, `“Que feio.”`, `“真难看。”`],
    [`Ouch, that could hurt. Try another idea.`, `Ay, eso podría doler. Prueba otra idea.`, `Aïe, ça pourrait faire mal. Essaie une autre idée.`, `Ai, isso pode magoar. Tente outra ideia.`, `哎哟，这话可能会伤人。换个办法试试吧。`],
    [`Walk away without saying anything`, `Irse sin decir nada`, `Partir sans rien dire`, `Ir embora sem dizer nada`, `一句话不说就走开`],
    [`Tika might think you don't care. Try another idea.`, `Tika podría pensar que no te importa. Prueba otra idea.`, `Tika pourrait croire que ça ne t'intéresse pas. Essaie une autre idée.`, `A Tika pode achar que você não liga. Tente outra ideia.`, `Tika可能会以为你不在乎。换个办法试试吧。`],
    [`Bo is sitting all alone and looks sad.`, `Bo está sentado solo y se ve triste.`, `Bo est assis tout seul et a l'air triste.`, `O Bo está sentado sozinho e parece triste.`, `Bo一个人坐着，看起来很难过。`],
    [`"Are you okay? Want to sit with me?"`, `“¿Estás bien? ¿Quieres sentarte conmigo?”`, `« Ça va ? Tu veux t'asseoir avec moi ? »`, `“Você está bem? Quer sentar comigo?”`, `“你还好吗？要不要和我坐在一起？”`],
    [`Yes! Checking on a friend is so kind.`, `¡Sí! Preocuparte por un amigo es muy amable.`, `Oui ! Prendre des nouvelles d'un ami, c'est très gentil.`, `Isso! Ver se um amigo está bem é muito gentil.`, `对！关心朋友真是太友善了。`],
    [`Point and laugh`, `Señalarlo y reírse`, `Le montrer du doigt et rire`, `Apontar e rir`, `指着他笑`],
    [`That could make Bo feel even sadder. Try another idea.`, `Eso podría hacer que Bo se sienta aún más triste. Prueba otra idea.`, `Bo pourrait se sentir encore plus triste. Essaie une autre idée.`, `Isso pode deixar o Bo ainda mais triste. Tente outra ideia.`, `这样可能会让Bo更难过。换个办法试试吧。`],
    [`Tell everyone Bo is crying`, `Decirle a todos que Bo está llorando`, `Dire à tout le monde que Bo pleure`, `Contar para todo mundo que o Bo está chorando`, `告诉所有人Bo在哭`],
    [`Bo might feel embarrassed. Try another idea.`, `Bo podría sentir vergüenza. Prueba otra idea.`, `Bo pourrait avoir honte. Essaie une autre idée.`, `O Bo pode ficar com vergonha. Tente outra ideia.`, `Bo可能会觉得很难为情。换个办法试试吧。`],
    [`Fizz gives you a present!`, `¡Fizz te da un regalo!`, `Fizz te donne un cadeau !`, `O Fizz te dá um presente!`, `Fizz送给你一份礼物！`],
    [`"Thank you, Fizz!"`, `“¡Gracias, Fizz!”`, `« Merci, Fizz ! »`, `“Obrigado, Fizz!”`, `“谢谢你，Fizz！”`],
    [`Yes! Saying thank you shows you care.`, `¡Sí! Dar las gracias muestra que te importa.`, `Oui ! Dire merci montre que tu tiens à l'autre.`, `Isso! Agradecer mostra que você se importa.`, `对！说谢谢表示你在乎对方。`],
    [`"I wanted something else."`, `“Yo quería otra cosa.”`, `« Je voulais autre chose. »`, `“Eu queria outra coisa.”`, `“我想要别的东西。”`],
    [`Hmm, that could hurt Fizz's feelings. Try another idea.`, `Mmm, eso podría herir los sentimientos de Fizz. Prueba otra idea.`, `Hum, ça pourrait faire de la peine à Fizz. Essaie une autre idée.`, `Hmm, isso pode magoar o Fizz. Tente outra ideia.`, `嗯，这样可能会让Fizz伤心。换个办法试试吧。`],
    [`Toss it on the floor`, `Tirarlo al piso`, `Le jeter par terre`, `Jogar no chão`, `把它扔在地上`],
    [`Fizz worked hard on that present. Try another idea.`, `Fizz se esforzó mucho con ese regalo. Prueba otra idea.`, `Fizz a fait beaucoup d'efforts pour ce cadeau. Essaie une autre idée.`, `O Fizz se esforçou muito nesse presente. Tente outra ideia.`, `Fizz为这份礼物花了很多心思。换个办法试试吧。`],
    [`Rumble says "Hi!" to you at the park.`, `Rumble te dice “¡Hola!” en el parque.`, `Rumble te dit « Salut ! » au parc.`, `Rumble diz “Oi!” para você no parque.`, `Rumble在公园里跟你说“你好！”`],
    [`Say "Hi!" back or give a wave`, `Decir “¡Hola!” o saludar con la mano`, `Répondre « Salut ! » ou faire coucou de la main`, `Dizer “Oi!” ou acenar`, `回一句“你好！”或者挥挥手`],
    [`Yes! A hello or a wave both work great.`, `¡Sí! Decir hola o saludar con la mano funcionan muy bien.`, `Oui ! Dire bonjour ou faire coucou, les deux sont super.`, `Isso! Dizer oi ou acenar, os dois são ótimos.`, `对！说你好或挥挥手都很棒。`],
    [`Shout "BOO!"`, `Gritar “¡BU!”`, `Crier « BOUH ! »`, `Gritar “BU!”`, `大喊“哇！”`],
    [`That might give Rumble a fright. Try another idea.`, `Eso podría asustar a Rumble. Prueba otra idea.`, `Ça pourrait faire peur à Rumble. Essaie une autre idée.`, `Isso pode assustar o Rumble. Tente outra ideia.`, `这可能会吓到Rumble。换个办法试试吧。`],
    [`Run away fast`, `Salir corriendo`, `Partir en courant`, `Sair correndo`, `飞快地跑开`],
    [`Rumble might feel sad. Try another idea.`, `Rumble podría sentirse triste. Prueba otra idea.`, `Rumble pourrait être triste. Essaie une autre idée.`, `O Rumble pode ficar triste. Tente outra ideia.`, `Rumble可能会难过。换个办法试试吧。`],
    [`Everyone is playing tag, but you want to play blocks.`, `Todos están jugando a perseguirse, pero tú quieres jugar con bloques.`, `Tout le monde joue au loup, mais toi, tu veux jouer aux blocs.`, `Todo mundo está brincando de pega-pega, mas você quer brincar de blocos.`, `大家都在玩捉人游戏，可你想玩积木。`],
    [`"Can we play blocks next?"`, `“¿Podemos jugar con bloques después?”`, `« On peut jouer aux blocs après ? »`, `“Podemos brincar de blocos depois?”`, `“接下来我们可以玩积木吗？”`],
    [`Yes! Asking for a turn to choose is fair.`, `¡Sí! Pedir un turno para elegir es justo.`, `Oui ! Demander son tour pour choisir, c'est juste.`, `Isso! Pedir a vez de escolher é justo.`, `对！请求轮到自己选，很公平。`],
    [`"Tag is dumb!"`, `“¡Ese juego es tonto!”`, `« Le loup, c'est nul ! »`, `“Pega-pega é chato!”`, `“捉人游戏真无聊！”`],
    [`Hmm, that could upset your friends. Try another idea.`, `Mmm, eso podría molestar a tus amigos. Prueba otra idea.`, `Hum, ça pourrait vexer tes amis. Essaie une autre idée.`, `Hmm, isso pode chatear seus amigos. Tente outra ideia.`, `嗯，这样可能会让朋友们不高兴。换个办法试试吧。`],
    [`Stomp off and slam the door`, `Irse pisando fuerte y dar un portazo`, `Partir en tapant des pieds et claquer la porte`, `Sair batendo o pé e bater a porta`, `跺着脚走开，还用力摔门`],
    [`That makes big feelings bigger. Try another idea.`, `Eso hace que los sentimientos grandes crezcan más. Prueba otra idea.`, `Ça rend les grosses émotions encore plus grosses. Essaie une autre idée.`, `Isso deixa os sentimentos grandes ainda maiores. Tente outra ideia.`, `这样会让大情绪变得更大。换个办法试试吧。`],

    // ---- Time to Switch ----
    [`Bubbles`, `Burbujas`, `Bulles`, `Bolhas`, `泡泡`],
    [`Pop the bubbles! Tap them.`, `¡Revienta las burbujas! Tócalas.`, `Éclate les bulles ! Touche-les.`, `Estoure as bolhas! Toque nelas.`, `戳破泡泡！点一点它们。`],
    [`Bye-bye, bubbles!`, `¡Adiós, burbujas!`, `Au revoir, les bulles !`, `Tchau, bolhas!`, `泡泡，再见！`],
    [`Painting`, `Pintar`, `Peinture`, `Pintura`, `画画`],
    [`Paint with your finger! Drag to draw rainbows.`, `¡Pinta con tu dedo! Arrastra para dibujar arcoíris.`, `Peins avec ton doigt ! Glisse pour dessiner des arcs-en-ciel.`, `Pinte com o dedo! Arraste para desenhar arco-íris.`, `用手指画画！拖动手指画出彩虹。`],
    [`Bye-bye, painting!`, `¡Adiós, pintura!`, `Au revoir, la peinture !`, `Tchau, pintura!`, `画画，再见！`],
    [`Star catching`, `Atrapar estrellas`, `Attrape-étoiles`, `Pegar estrelas`, `接星星`],
    [`Tap the falling stars to catch them!`, `¡Toca las estrellas que caen para atraparlas!`, `Touche les étoiles qui tombent pour les attraper !`, `Toque nas estrelas caindo para pegá-las!`, `点击掉下来的星星，把它们接住！`],
    [`Bye-bye, stars!`, `¡Adiós, estrellas!`, `Au revoir, les étoiles !`, `Tchau, estrelas!`, `星星，再见！`],
    [`Get a star!`, `¡Gana una estrella!`, `Gagne une étoile !`, `Ganhe uma estrela!`, `得到一颗星星！`],
    [`a star`, `una estrella`, `une étoile`, `uma estrela`, `一颗星星`],
    [`First {a}, then {b}.`, `Primero {a}, después {b}.`, `D'abord {a}, ensuite {b}.`, `Primeiro {a}, depois {b}.`, `先{a}，然后{b}。`],
    [`Soon it will be time to switch. Keep playing a little more!`, `Pronto será hora de cambiar. ¡Sigue jugando un poquito más!`, `Bientôt, ce sera le moment de changer. Continue à jouer encore un peu !`, `Logo vai ser hora de trocar. Continue brincando mais um pouquinho!`, `马上就要换活动了。再玩一小会儿吧！`],
    [`Almost time…`, `Ya casi…`, `C'est presque l'heure…`, `Está quase na hora…`, `时间快到了……`],
    [`{bye} I'm ready`, `{bye} Estoy listo`, `{bye} Je suis prêt`, `{bye} Estou pronto`, `{bye} 我准备好了`],
    [`I'm ready!`, `¡Estoy listo!`, `Je suis prêt !`, `Estou pronto!`, `我准备好了！`],
    [`Time to switch! Take a big breath and say "{bye}" Then tap the button.`, `¡Hora de cambiar! Respira hondo y di “{bye}”. Luego toca el botón.`, `C'est l'heure de changer ! Respire bien fort et dis « {bye} ». Puis touche le bouton.`, `Hora de trocar! Respire fundo e diga “{bye}”. Depois toque no botão.`, `该换活动啦！深吸一口气，说“{bye}”，然后点按钮。`],
    [`Drag your finger to paint!`, `¡Arrastra tu dedo para pintar!`, `Glisse ton doigt pour peindre !`, `Arraste o dedo para pintar!`, `拖动手指来画画！`],
    [`Time to switch!`, `¡Hora de cambiar!`, `C'est l'heure de changer !`, `Hora de trocar!`, `该换活动啦！`],
    [`Take a big breath first`, `Primero respira hondo`, `Respire d'abord bien fort`, `Primeiro respire fundo`, `先深吸一口气`],
    [`Switch star!`, `¡Estrella del cambio!`, `Étoile du changement !`, `Estrela da troca!`, `切换之星！`],
    [`You stopped when it was time and switched 3 times. Switching is hard, and you did it!`, `Paraste cuando era hora y cambiaste 3 veces. Cambiar es difícil, ¡y lo lograste!`, `Tu t'es arrêté au bon moment et tu as changé 3 fois. Changer, c'est dur, et tu as réussi !`, `Você parou na hora certa e trocou 3 vezes. Trocar é difícil, e você conseguiu!`, `时间到了你就停下来，换了3次活动。换活动很难，可你做到了！`]
  ];

  const LANGS = { en: { name: 'English', speech: 'en-US' }, es: { name: 'Español', speech: 'es-ES' }, fr: { name: 'Français', speech: 'fr-FR' }, pt: { name: 'Português', speech: 'pt-BR' }, zh: { name: '中文', speech: 'zh-CN' } };
  const LANG_KEYS = ['es', 'fr', 'pt', 'zh'];
  const norm = s => String(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
  const DICT = { es: {}, fr: {}, pt: {}, zh: {} };
  ROWS.forEach(r => LANG_KEYS.forEach((l, i) => { DICT[l][norm(r[0])] = r[i + 1]; }));
  const MISSING = new Set(); window.__zibMissing = MISSING;
  function _(s, v) {
    if (s == null || s === '') return s;
    let out = s;
    if (P.lang && P.lang !== 'en') { const hit = DICT[P.lang] && DICT[P.lang][norm(s)]; if (hit) out = hit; else MISSING.add(s); }
    if (v) out = out.replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m));
    return out;
  }
  if (!P.lang) { const nav = (navigator.language || 'en').slice(0, 2).toLowerCase(); P.lang = LANGS[nav] ? nav : 'en'; }
  if (P.rate == null) P.rate = 0.92;
  if (P.pitch == null) P.pitch = 1.25;
  if (P.voice == null) P.voice = '';

  // ---- voices ----
  let VOICES = [];
  const vlang = v => (v.lang || '').toLowerCase().replace('_', '-');
  function langVoices() { const pre = LANGS[P.lang].speech.slice(0, 2).toLowerCase(); return VOICES.filter(v => vlang(v).startsWith(pre)); }
  function pickVoice() {
    const list = langVoices(), want = LANGS[P.lang].speech.toLowerCase();
    if (P.voice) { const v = list.find(x => x.voiceURI === P.voice); if (v) return v; }
    return list.find(v => v.localService && vlang(v) === want) || list.find(v => vlang(v) === want) || list[0] || null;
  }
  // ---- character voices: pre-recorded clips, device voice as backup ----
  const CHARS = {
    zib: { name: 'Zib', desc: 'Squeaky alien', speed: 1.06, look: { rainbow: true, eyes: 3, hue: 0 } },
    luna: { name: 'Luna', desc: 'Calm and gentle', speed: 0.93, look: { hue: 300, eyes: 2 } },
    gus: { name: 'Gus', desc: 'Gentle giant', speed: 0.90, look: { hue: 205, eyes: 1, big: 1.12 } }
  };
  if (P.char == null) P.char = 'zib';

  // Saved progress lives in the browser and can be edited by anyone with that device, so every
  // value is checked before use: unknown languages/characters fall back to defaults, numbers are clamped.
  (function cleanSaved() {
    const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    if (!Object.prototype.hasOwnProperty.call(LANGS, P.lang)) P.lang = 'en';
    if (!Object.prototype.hasOwnProperty.call(CHARS, P.char)) P.char = 'zib';
    P.rate = num(P.rate, 0.6, 1.3, 0.92);
    P.pitch = num(P.pitch, 0.5, 2, 1.25);
    P.stars = Math.floor(num(P.stars, 0, 9999, 0));
    P.voice = typeof P.voice === 'string' ? P.voice.slice(0, 200) : '';
    ['calm', 'read', 'sound'].forEach(k => { P[k] = P[k] === true; });
    const played = {};
    if (P.played && typeof P.played === 'object') {
      Object.keys(P.played).slice(0, 50).forEach(k => {
        if (/^[a-z0-9_-]{1,30}$/i.test(k)) played[k] = Math.floor(num(P.played[k], 0, 9999, 0));
      });
    }
    P.played = played;
    save();
  })();
  const charName = () => (CHARS[P.char] ? CHARS[P.char].name : 'Zib');
  const charLook = () => (CHARS[P.char] ? CHARS[P.char].look : CHARS.zib.look);
  const VO = { idx: {}, buf: {}, loading: {}, ctx: null, src: null, token: 0, stats: { hit: 0, miss: [] } };
  window.__zibVoice = VO;
  function audioCtx() {
    try {
      if (!VO.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { VO.ctx = new AC(); VO.gain = VO.ctx.createGain(); VO.gain.gain.value = 0.95; VO.gain.connect(VO.ctx.destination); } }
      if (VO.ctx && VO.ctx.state === 'suspended') VO.ctx.resume().catch(() => {});
    } catch (e) {}
    return VO.ctx;
  }
  async function loadIndex(lang) {
    if (VO.idx[lang]) return VO.idx[lang];
    const j = await (await fetch(`voices/${lang}.json`)).json();
    const map = new Map(); j.keys.forEach((k, i) => map.set(k, j.clips[i]));
    VO.idx[lang] = { map, keys: j.keys.slice().sort((a, b) => b.length - a.length) };
    return VO.idx[lang];
  }
  function loadBuf(lang, ch) {
    const id = lang + '_' + ch;
    if (VO.buf[id]) return Promise.resolve(VO.buf[id]);
    if (!VO.loading[id]) VO.loading[id] = (async () => {
      const ctx = audioCtx(); if (!ctx) throw new Error('no audio');
      const ab = await (await fetch(`voices/${id}.mp3`)).arrayBuffer();
      const b = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
      VO.buf[id] = b; return b;
    })().catch(e => { delete VO.loading[id]; throw e; });
    return VO.loading[id];
  }
  function preloadVoice() {
    if (!P.read || !CHARS[P.char]) return;
    loadIndex(P.lang).catch(() => {});
    if (audioCtx()) loadBuf(P.lang, P.char).catch(() => {});
  }
  function segmentsFor(text, idx) {
    let r = norm(text); const segs = [];
    while (r.length) {
      const k = idx.keys.find(x => r.startsWith(x));
      if (!k) return null;
      segs.push(idx.map.get(k)); r = r.slice(k.length).trim();
    }
    return segs;
  }
  function stopVoice() {
    VO.token++;
    try { VO.src && VO.src.stop(); } catch (e) {}
    VO.src = null;
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  }
  async function playChar(text, tk) {
    try {
      const ctx = audioCtx(); if (!ctx) return false;
      const idx = await loadIndex(P.lang);
      const segs = segmentsFor(text, idx); if (!segs) return false;
      const buf = await loadBuf(P.lang, P.char);
      const sp = CHARS[P.char].speed;
      for (const [s, e] of segs) {
        if (tk !== VO.token) return true;
        await new Promise(res => {
          const src = ctx.createBufferSource(); src.buffer = buf; src.connect(VO.gain);
          src.onended = res; VO.src = src;
          src.start(0, s / sp, (e - s) / sp + 0.04);
        });
      }
      return true;
    } catch (e) { return false; }
  }
  function speak(text) {
    stopVoice();
    const tk = VO.token;
    if (CHARS[P.char]) { playChar(text, tk).then(ok => { if (ok) VO.stats.hit++; else { VO.stats.miss.push(P.lang + ': ' + text); if (tk === VO.token) deviceSpeak(text); } }); return; }
    deviceSpeak(text);
  }
  function deviceSpeak(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LANGS[P.lang].speech;
      const v = pickVoice(); if (v) u.voice = v;
      u.rate = P.rate; u.pitch = P.pitch;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function fillVoiceSel() {
    const sel = document.getElementById('voiceSel'); if (!sel) return;
    const list = langVoices();
    sel.innerHTML = '';
    const o = document.createElement('option'); o.value = ''; o.textContent = _('Automatic'); sel.append(o);
    list.forEach(v => { const op = document.createElement('option'); op.value = v.voiceURI; op.textContent = `${v.name} (${v.lang})`; sel.append(op); });
    sel.value = list.some(v => v.voiceURI === P.voice) ? P.voice : '';
    document.getElementById('voiceNote').hidden = list.length > 0 || VOICES.length === 0;
  }
  function loadVoices() { try { VOICES = (window.speechSynthesis && speechSynthesis.getVoices()) || []; } catch (e) { VOICES = []; } fillVoiceSel(); }
  try { window.speechSynthesis && speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {}

  // ================= friends =================
  const FRIENDS = [
    { name: 'Zib', hue: 0, rainbow: true, eyes: 3 },
    { name: 'Pip', hue: 140, eyes: 1 }, { name: 'Mo', hue: 28, eyes: 3 }, { name: 'Bo', hue: 200, eyes: 2 },
    { name: 'Lu', hue: 320, eyes: 2 }, { name: 'Tika', hue: 48, eyes: 1 }, { name: 'Rumble', hue: 265, eyes: 3 },
    { name: 'Fizz', hue: 172, eyes: 2 }, { name: 'Nori', hue: 6, eyes: 1 }
  ];
  const friendBy = n => FRIENDS.find(f => f.name === n) || FRIENDS[1];
  const unlockedCount = () => Math.min(FRIENDS.length, 2 + Math.floor(P.stars / 2));

  // ================= fuzzy alien renderer =================
  const MOODS = {
    happy: { brow: 'up', mouth: 'grin' }, excited: { brow: 'up', mouth: 'grin', sparkle: 1 },
    calm: { brow: null, mouth: 'smile', lids: 0.45 }, neutral: { brow: null, mouth: 'smile' },
    sad: { brow: 'sad', mouth: 'frown', tears: 1 }, angry: { brow: 'angry', mouth: 'flat', steam: 1 },
    frustrated: { brow: 'angry', mouth: 'wavy', steam: 1 }, scared: { brow: 'sad', high: 1, mouth: 'o', sweat: 1 },
    worried: { brow: 'sad', mouth: 'wavy', sweat: 1 }, surprised: { brow: 'up', high: 1, mouth: 'o' },
    overwhelmed: { brow: 'sad', mouth: 'wavy', swirl: 1 }
  };
  function drawFuzzy(ctx, x, y, R, o) {
    const t = o.t || 0, hue = o.hue || 0, M = MOODS[o.mood || 'happy'] || MOODS.happy;
    const ink = '#2a1840';
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.tilt || 0);
    if (o.scale) ctx.scale(o.scale, o.scale);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const locked = !!o.locked;
    const base = l => locked ? `hsl(250 20% ${l}%)` : `hsl(${hue} 85% ${l}%)`;
    const fur = (i, n, l) => locked ? `hsl(250 18% ${l}%)` : o.rainbow ? `hsl(${(hue + i / n * 360) % 360} 90% ${l}%)` : `hsl(${hue} 86% ${l}%)`;

    // antennae
    for (const side of [-1, 1]) {
      const wob = Math.sin(t * 3 + side) * R * 0.07;
      ctx.strokeStyle = locked ? '#9d97bf' : `hsl(${hue} 55% 36%)`; ctx.lineWidth = R * 0.09;
      ctx.beginPath(); ctx.moveTo(side * R * 0.32, -R * 0.8);
      ctx.quadraticCurveTo(side * R * 0.18 + wob, -R * 1.35, side * R * 0.72 + wob, -R * 1.42); ctx.stroke();
      ctx.fillStyle = locked ? '#bdb7dc' : `hsl(${(hue + 160) % 360} 92% 66%)`;
      ctx.beginPath(); ctx.arc(side * R * 0.72 + wob, -R * 1.42, R * 0.17, 0, Math.PI * 2); ctx.fill();
    }
    // body
    if (o.rainbow && !locked && ctx.createConicGradient) {
      const g = ctx.createConicGradient(0, 0, 0);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(hue + i * 60) % 360} 85% 60%)`);
      ctx.fillStyle = g;
    } else ctx.fillStyle = base(60);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    const N = 80, seed = o.seed || 0;
    ctx.lineWidth = Math.max(1.3, R * 0.075);
    for (let i = 0; i < N; i++) {
      const j1 = hsh(seed + i * 3.1), j2 = hsh(seed + i * 7.7);
      const a = i / N * Math.PI * 2 + (j1 - 0.5) * 0.08, a2 = a + (j2 - 0.5) * 0.18;
      ctx.strokeStyle = fur(i, N, i % 2 ? 50 : 70);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
      ctx.lineTo(Math.cos(a2) * R * (1.08 + j2 * 0.12), Math.sin(a2) * R * (1.08 + j2 * 0.12)); ctx.stroke();
    }
    if (locked) {
      ctx.fillStyle = '#fff'; ctx.font = `700 ${R * 0.9}px Fredoka, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, R * 0.05); ctx.restore(); return;
    }

    // eyes
    const L = { 1: [[0, -0.36, 0.4]], 2: [[-0.34, -0.42, 0.31], [0.34, -0.42, 0.31]], 3: [[-0.48, -0.34, 0.26], [0, -0.56, 0.31], [0.48, -0.34, 0.26]] }[o.eyes || 2];
    const look = o.look || [x, y + 200];
    const c = Math.cos(-(o.tilt || 0)), s = Math.sin(-(o.tilt || 0));
    const lx0 = look[0] - x, ly0 = look[1] - y;
    const lx = lx0 * c - ly0 * s, ly = lx0 * s + ly0 * c;
    const lids = Math.max(o.blink || 0, M.lids || 0);
    for (const [ex, ey, er] of L) {
      const cx = ex * R, cy = ey * R, r = er * R;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `hsl(${hue} 50% 28%)`; ctx.lineWidth = Math.max(1.2, R * 0.045); ctx.stroke();
      if (o.happyEyes) {
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, R * 0.08);
        ctx.beginPath(); ctx.arc(cx, cy + r * 0.25, r * 0.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else {
        let dx = lx - cx, dy = ly - cy; const dl = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dl / (R * 3)) * r * 0.42;
        const px = cx + dx / dl * k, py = cy + dy / dl * k;
        if (M.swirl) {
          ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, R * 0.04); ctx.beginPath();
          for (let a = 0; a < Math.PI * 5; a += 0.2) { const rr = r * 0.08 + a / (Math.PI * 5) * r * 0.62; ctx.lineTo(cx + Math.cos(a + t * 3) * rr, cy + Math.sin(a + t * 3) * rr); }
          ctx.stroke();
        } else {
          const pr = M.high ? r * 0.32 : r * 0.46;
          ctx.fillStyle = '#1b1030'; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - pr * 0.33, py - pr * 0.37, pr * 0.3, 0, Math.PI * 2); ctx.fill();
        }
        if (lids > 0) {
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2); ctx.clip();
          ctx.fillStyle = o.rainbow ? `hsl(${(hue + 40) % 360} 80% 56%)` : base(54);
          ctx.fillRect(cx - r - 1, cy - r - 1, 2 * r + 2, (2 * r + 2) * lids); ctx.restore();
        }
      }
      // brows
      if (M.brow) {
        const by = cy - r * (M.high ? 1.6 : 1.32);
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, R * 0.075); ctx.beginPath();
        if (Math.abs(cx) < 0.01) {
          if (M.brow === 'angry') { ctx.moveTo(-r * 0.85, by - r * 0.1); ctx.lineTo(0, by + r * 0.28); ctx.lineTo(r * 0.85, by - r * 0.1); }
          else if (M.brow === 'sad') { ctx.moveTo(-r * 0.85, by + r * 0.15); ctx.lineTo(0, by - r * 0.25); ctx.lineTo(r * 0.85, by + r * 0.15); }
          else ctx.arc(0, by + r * 0.6, r * 0.8, Math.PI * 1.22, Math.PI * 1.78);
        } else {
          const side = cx > 0 ? 1 : -1, ox = cx + side * r * 0.85, ix = cx - side * r * 0.85;
          let oy = by, iy = by;
          if (M.brow === 'angry') { iy = by + r * 0.38; oy = by - r * 0.1; }
          else if (M.brow === 'sad') { iy = by - r * 0.32; oy = by + r * 0.15; }
          if (M.brow === 'up') ctx.arc(cx, by + r * 0.6, r * 0.8, Math.PI * 1.22, Math.PI * 1.78);
          else { ctx.moveTo(ix, iy); ctx.lineTo(ox, oy); }
        }
        ctx.stroke();
      }
    }

    // mouth
    let mtype = M.mouth;
    const talk = o.talk || 0;
    const my = R * 0.28, mw = R * 0.5;
    ctx.strokeStyle = ink; ctx.fillStyle = '#3b0d43'; ctx.lineWidth = Math.max(2, R * 0.075);
    if ((mtype === 'smile' || mtype === 'grin') && talk > 0.05) mtype = 'grin';
    if (mtype === 'grin') {
      const open = mtype === 'grin' && talk > 0.05 ? 0.2 + talk * 0.7 : (M.mouth === 'grin' ? 0.55 : 0.3);
      const mh = R * (0.08 + 0.32 * open);
      ctx.beginPath(); ctx.moveTo(-mw, my); ctx.quadraticCurveTo(0, my + R * 0.06, mw, my);
      ctx.quadraticCurveTo(mw * 0.85, my + mh * 1.7, 0, my + mh * 1.6); ctx.quadraticCurveTo(-mw * 0.85, my + mh * 1.7, -mw, my); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#ff6f9c'; ctx.beginPath(); ctx.ellipse(0, my + mh * 1.55, mw * 0.5, mh * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-mw * 0.32, my, mw * 0.24, R * 0.09); ctx.fillRect(mw * 0.08, my, mw * 0.24, R * 0.09);
      ctx.restore();
    } else if (mtype === 'smile') {
      ctx.beginPath(); ctx.moveTo(-mw * 0.8, my); ctx.quadraticCurveTo(0, my + R * 0.3, mw * 0.8, my); ctx.stroke();
    } else if (mtype === 'frown') {
      ctx.beginPath(); ctx.moveTo(-mw * 0.8, my + R * 0.2); ctx.quadraticCurveTo(0, my - R * 0.12, mw * 0.8, my + R * 0.2); ctx.stroke();
    } else if (mtype === 'o') {
      ctx.beginPath(); ctx.ellipse(0, my + R * 0.1, R * 0.17, R * 0.21, 0, 0, Math.PI * 2); ctx.fill();
    } else if (mtype === 'wavy') {
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) { const px = -mw * 0.8 + i / 16 * mw * 1.6; ctx.lineTo(px, my + R * 0.1 + Math.sin(i / 16 * Math.PI * 3 + t * 4) * R * 0.05); }
      ctx.stroke();
    } else if (mtype === 'flat') {
      ctx.beginPath(); ctx.moveTo(-mw * 0.7, my + R * 0.12); ctx.lineTo(mw * 0.7, my + R * 0.12); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-mw * 0.5, my + R * 0.07, mw, R * 0.05);
    }

    // extras
    if (M.tears) {
      ctx.fillStyle = '#6fc6ff';
      for (const side of [-1, 1]) {
        const ty = R * (-0.05 + ((t * 0.6 + (side > 0 ? 0.5 : 0)) % 1) * 0.4);
        const tx = side * R * 0.42;
        ctx.beginPath(); ctx.moveTo(tx, ty - R * 0.12); ctx.quadraticCurveTo(tx + R * 0.09, ty + R * 0.02, tx, ty + R * 0.07);
        ctx.quadraticCurveTo(tx - R * 0.09, ty + R * 0.02, tx, ty - R * 0.12); ctx.fill();
      }
    }
    if (M.sweat) {
      ctx.fillStyle = '#8fd6ff'; const sx = R * 0.88, sy = -R * 0.5 + Math.sin(t * 2) * R * 0.03;
      ctx.beginPath(); ctx.moveTo(sx, sy - R * 0.16); ctx.quadraticCurveTo(sx + R * 0.12, sy + R * 0.03, sx, sy + R * 0.09);
      ctx.quadraticCurveTo(sx - R * 0.12, sy + R * 0.03, sx, sy - R * 0.16); ctx.fill();
    }
    if (M.steam) {
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        const ph = (t * 0.8 + k / 3) % 1;
        ctx.fillStyle = `rgba(180, 180, 200, ${0.8 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(side * R * (0.95 + ph * 0.25), -R * (0.75 + ph * 0.55), R * (0.08 + ph * 0.1), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (M.sparkle) {
      ctx.fillStyle = '#ffd84d';
      for (let k = 0; k < 4; k++) { const a = t * 1.5 + k * Math.PI / 2; starPath(ctx, Math.cos(a) * R * 1.4, Math.sin(a) * R * 1.1 - R * 0.1, R * 0.12, t * 3); ctx.fill(); }
    }
    ctx.restore();
  }

  // ================= sound + speech =================
  let actx = null;
  function tone(f, d = 0.16, type = 'sine', vol = 0.05) {
    if (!P.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(), n = actx.currentTime;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + d);
      o.connect(g).connect(actx.destination); o.start(n); o.stop(n + d + 0.05);
    } catch (e) {}
  }
  const chime = () => { tone(523); setTimeout(() => tone(659), 110); setTimeout(() => tone(784), 220); };
  const ding = () => tone(880, 0.12, 'sine', 0.04);
  const boop = () => tone(300, 0.2, 'triangle', 0.035);

  const sayEl = $('say');
  const zib = { mood: 'happy', talkUntil: 0, cheerUntil: 0, breath: 0 };
  function say(text, mood, raw) {
    if (!raw) text = _(text);
    sayEl.textContent = text;
    zib.talkUntil = performance.now() + Math.min(4200, 500 + text.length * 45);
    if (mood) zib.mood = mood;
    if (P.read) speak(text);
  }

  // ================= toggles =================
  function applySettings() {
    document.body.classList.toggle('calm', !!P.calm);
    $('calmT').setAttribute('aria-pressed', !!P.calm);
    $('readT').setAttribute('aria-pressed', !!P.read);
    $('soundT').setAttribute('aria-pressed', !!P.sound);
    $('starCount').textContent = P.stars;
  }
  $('calmT').onclick = () => { P.calm = !P.calm; save(); applySettings(); say(P.calm ? 'Calm mode is on. Everything is softer and slower.' : 'Calm mode is off.', 'calm'); };
  $('readT').onclick = () => { P.read = !P.read; save(); applySettings(); if (!P.read) stopVoice(); else preloadVoice(); say(P.read ? 'Okay! I will read everything out loud.' : 'Okay, I will stay quiet.', 'happy'); };
  $('soundT').onclick = () => { P.sound = !P.sound; save(); applySettings(); if (P.sound) ding(); };
  applySettings();

  // ---- language switching ----
  const T_ELS = Array.from(document.querySelectorAll('[data-t]'));
  T_ELS.forEach(el => { el.dataset.src = el.innerHTML.trim(); });
  const TA_ELS = Array.from(document.querySelectorAll('[data-ta]'));
  TA_ELS.forEach(el => { el.dataset.srcA = el.getAttribute('aria-label') || ''; });
  function applyLang() {
    document.documentElement.lang = P.lang === 'zh' ? 'zh-CN' : P.lang;
    T_ELS.forEach(el => { el.innerHTML = _(el.dataset.src); });
    TA_ELS.forEach(el => el.setAttribute('aria-label', _(el.dataset.srcA)));
    document.querySelectorAll('#langChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === P.lang)));
    $('langSel').value = P.lang;
    fillVoiceSel();
    if (typeof rebuildPickers === 'function' && $('charPickTitle').childElementCount) rebuildPickers();
  }
  function setLang(l) {
    if (!LANGS[l] || l === P.lang) return;
    P.lang = l; P.voice = ''; save(); applyLang(); preloadVoice();
    if (typeof titleOn !== 'undefined' && titleOn) { if (P.read) speak(_('Tap the button to start!')); return; }
    if (screen === 'hub') { renderHub(); say('Welcome back! Pick any game you like.', 'happy'); }
    else show(screen);
  }
  Object.entries(LANGS).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.lang = k; b.lang = k; b.textContent = v.name;
    b.onclick = () => setLang(k); $('langChips').append(b);
    const o = document.createElement('option'); o.value = k; o.textContent = v.name; $('langSel').append(o);
  });
  $('langSel').onchange = () => setLang($('langSel').value);
  $('voiceSel').onchange = () => { P.voice = $('voiceSel').value; save(); speak(_("Hi! I'm {name}. This is how I sound.", { name: charName() })); };
  $('rateIn').value = P.rate; $('pitchIn').value = P.pitch;
  $('rateIn').oninput = () => { P.rate = +$('rateIn').value; save(); };
  $('pitchIn').oninput = () => { P.pitch = +$('pitchIn').value; save(); };
  $('rateIn').onchange = $('pitchIn').onchange = () => speak(_("Hi! I'm {name}. This is how I sound.", { name: charName() }));
  $('testVoice').onclick = () => { audioCtx(); speak(_("Hi! I'm {name}. This is how I sound.", { name: charName() })); };
  function drawCharIcon(cv, key) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    const lk = CHARS[key].look;
    drawFuzzy(c, cv.width / 2, cv.height * 0.6, cv.width * 0.27, { hue: lk.hue, rainbow: lk.rainbow, eyes: lk.eyes, mood: 'happy', t: 0.5, seed: 4 });
  }
  function buildCharPicker(box, withOff, withDevice) {
    box.innerHTML = '';
    const opts = Object.keys(CHARS).concat(withDevice ? ['device'] : []).concat(withOff ? ['off'] : []);
    opts.forEach(key => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'char-btn' + (CHARS[key] ? '' : ' off'); b.dataset.char = key;
      if (CHARS[key]) {
        const cv = document.createElement('canvas'); cv.width = 84; cv.height = 84; drawCharIcon(cv, key); b.append(cv);
        const sp = document.createElement('span'); sp.innerHTML = `${CHARS[key].name}<small>${_(CHARS[key].desc)}</small>`; b.append(sp);
      } else b.textContent = key === 'off' ? '🔇 ' + _('Voice off') : '📱 ' + _('Device voice');
      b.onclick = () => pickChar(key);
      box.append(b);
    });
    syncCharPickers();
  }
  function syncCharPickers() {
    document.querySelectorAll('.char-btn').forEach(b => {
      const k = b.dataset.char;
      const on = k === 'off' ? !P.read : (P.read || box_is_settings(b)) && P.char === k;
      b.setAttribute('aria-pressed', String(on));
    });
    $('deviceBox').hidden = P.char !== 'device';
  }
  const box_is_settings = b => !!b.closest('.settings');
  function pickChar(key) {
    audioCtx();
    if (key === 'off') { P.read = false; save(); applySettings(); stopVoice(); syncCharPickers(); return; }
    P.char = key; P.read = true; save(); applySettings(); syncCharPickers();
    preloadVoice();
    speak(_("Hi! I'm {name}. This is how I sound.", { name: charName() }));
  }
  function rebuildPickers() { buildCharPicker($('charPickTitle'), true, false); buildCharPicker($('charPickSet'), false, true); }
  applyLang();
  rebuildPickers();
  loadVoices();
  $('gearBtn').onclick = () => { $('settings').hidden = false; $('calmT').focus(); };
  $('setClose').onclick = () => { $('settings').hidden = true; $('gearBtn').focus(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('settings').hidden) $('setClose').click(); });
  document.body.dataset.screen = 'hub';

  // ================= confetti =================
  const fxCv = $('fx'); const parts = [];
  function confetti() {
    if (P.calm) return;
    const W = innerWidth;
    for (let i = 0; i < 90; i++) parts.push({ x: W / 2 + rand(-80, 80), y: innerHeight * 0.35, vx: rand(-7, 7), vy: rand(-12, -4), rot: rand(0, 6), vr: rand(-0.3, 0.3), s: rand(5, 9), hue: rand(0, 360), life: 0, star: Math.random() < 0.4 });
  }

  // ================= navigation =================
  let screen = 'hub';
  const games = {};
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== id; });
    $('modal').hidden = true;
    screen = id;
    document.body.dataset.screen = id;
    $('homeBtn').hidden = id === 'hub';
    window.scrollTo(0, 0);
    if (id === 'hub') renderHub();
    else games[id].start();
  }
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
  $('homeBtn').onclick = () => { show('hub'); say('Welcome back! Pick any game you like.', 'happy'); };
  $('modalHome').onclick = () => { show('hub'); say('Great job today! Pick another game or take a rest.', 'happy'); };
  $('againBtn').onclick = () => show(screen);

  function award(game, title, text, raw) {
    if (!raw) text = _(text);
    title = _(title);
    const before = unlockedCount();
    P.stars++; P.played[game] = (P.played[game] || 0) + 1; save(); applySettings();
    const after = unlockedCount();
    zib.cheerUntil = performance.now() + 2500;
    chime(); confetti();
    $('modalTitle').textContent = title;
    const nf = $('newFriendCv');
    if (after > before) {
      const f = FRIENDS[after - 1];
      $('modalText').textContent = _('{text} You earned a star and found a new friend: {name}!', { text, name: f.name });
      nf.hidden = false; const c = nf.getContext('2d'); c.clearRect(0, 0, 180, 180);
      drawFuzzy(c, 90, 104, 52, { hue: f.hue, eyes: f.eyes, mood: 'excited', t: 0.4, seed: 3 });
      say(_('Yay! You found a new friend. Say hi to {name}!', { name: f.name }), 'excited', 1);
    } else {
      $('modalText').textContent = _('{text} You earned a star!', { text });
      nf.hidden = true;
      say('You did it! I am so proud of you.', 'excited');
    }
    $('modal').hidden = false;
    $('againBtn').focus();
  }

  // ================= hub =================
  function renderHub() {
    document.querySelectorAll('[data-earned]').forEach(el => {
      const n = P.played[el.dataset.earned] || 0;
      el.textContent = '★'.repeat(Math.min(n, 5)) + (n > 5 ? '+' : '');
      el.setAttribute('aria-label', _('{n} stars earned', { n }));
    });
    document.querySelectorAll('[data-badge]').forEach(el => { el.hidden = !!P.played[el.dataset.badge]; });
    const row = $('friendRow'); row.innerHTML = '';
    const n = unlockedCount();
    FRIENDS.forEach((f, i) => {
      const box = document.createElement('div');
      box.className = 'friend' + (i < n ? '' : ' locked');
      const cv = document.createElement('canvas'); cv.width = 168; cv.height = 168;
      const sp = document.createElement('span'); sp.textContent = i < n ? f.name : '???';
      box.append(cv, sp); row.append(box);
      const c = cv.getContext('2d');
      drawFuzzy(c, 84, 98, 46, { hue: f.hue, rainbow: f.rainbow, eyes: f.eyes, mood: 'happy', locked: i >= n, t: i, seed: i * 9 });
    });
    const left = FRIENDS.length - n;
    const kk = 2 - (P.stars % 2);
    $('friendHint').textContent = left ? (kk === 1 ? _('You have met {n} friends. Earn 1 more star to meet the next one.', { n }) : _('You have met {n} friends. Earn {k} more stars to meet the next one.', { n, k: kk })) : _('You met every fuzzy friend!');
  }

  // ================= Balloon Breathing =================
  const B = { state: 'ready', b: 0, count: 0, goal: 5, holding: false, warned: false };
  games.breathe = B;
  const holdBtn = $('holdBtn');
  B.start = function () {
    Object.assign(B, { state: 'ready', b: 0, count: 0, holding: false, warned: false });
    $('reflect').hidden = true; holdBtn.hidden = false; renderDots();
    say('Let’s fill the balloon together. Hold the button and breathe in slowly through your nose.', 'calm');
  };
  function renderDots() { $('breathDots').innerHTML = Array.from({ length: B.goal }, (_, i) => `<i class="${i < B.count ? 'on' : ''}"></i>`).join(''); }
  const press = v => { B.holding = v; holdBtn.classList.toggle('down', v); };
  holdBtn.addEventListener('pointerdown', e => { e.preventDefault(); holdBtn.setPointerCapture?.(e.pointerId); press(true); });
  holdBtn.addEventListener('pointerup', () => press(false));
  holdBtn.addEventListener('pointercancel', () => press(false));
  holdBtn.addEventListener('contextmenu', e => e.preventDefault());
  holdBtn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(true); } });
  holdBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(false); } });
  B.update = function (dt) {
    if (B.state === 'ready') {
      B.b = Math.max(0, B.b - dt / 700);
      if (B.holding) { B.state = 'in'; B.warned = false; say('Breathe in… 1… 2… 3… 4…', 'calm'); }
    } else if (B.state === 'in') {
      if (B.holding) {
        B.b += dt / 4000;
        if (B.b >= 1) { B.b = 1; B.state = 'full'; say('Full! Now let go and blow out slowly, like cooling soup.', 'calm'); ding(); }
      } else { B.state = 'ready'; if (!B.warned) { B.warned = true; say('Almost! Keep holding until the balloon is big and round.', 'calm'); } }
    } else if (B.state === 'full') {
      if (!B.holding) { B.state = 'out'; say('Breathe out… slooowly…', 'calm'); }
    } else if (B.state === 'out') {
      B.b -= dt / 5000;
      if (B.b <= 0) {
        B.b = 0; B.count++; renderDots(); tone(440 + B.count * 60, 0.25);
        if (B.count >= B.goal) { B.state = 'reflect'; holdBtn.hidden = true; $('reflect').hidden = false; say('Five big breaths! Check your body. How do you feel now?', 'calm'); $('reflect').querySelector('button').focus(); }
        else { B.state = 'ready'; say(_('Nice! That’s {n} of {g}. Hold the button for the next breath.', { n: B.count, g: B.goal }), 'calm', 1); }
      }
    }
    holdBtn.textContent = _({ ready: 'Hold to breathe in', in: 'Breathing in…', full: 'Let go to breathe out', out: 'Breathing out…', reflect: '' }[B.state]);
    zib.breath = B.b;
  };
  $('reflect').querySelectorAll('button').forEach(b => b.onclick = () => {
    const f = b.dataset.feel;
    const msg = { calm: 'Calmer! You noticed your body change. That is a super skill.', same: 'That’s okay. Breathing gets stronger the more you practice.', wiggly: 'Let’s shake the wiggles out: shake your hands and count to five. Then try more breaths anytime.' }[f];
    award('breathe', 'Balloon master!', msg);
  });
  B.draw = function (t) {
    const { ctx, w, h } = fitCanvas($('balloon'));
    ctx.clearRect(0, 0, w, h);
    const hue = (B.count * 55 + 330) % 360;
    const r = 36 + B.b * (Math.min(w, h) * 0.36 - 36);
    const cx = w / 2, cy = h * 0.45 - B.b * 10;
    ctx.strokeStyle = '#8e88b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy + r * 1.15);
    for (let i = 1; i <= 10; i++) ctx.lineTo(cx + Math.sin(i * 0.9 + t * 2) * 5, cy + r * 1.15 + i * ((h - (cy + r * 1.15)) / 10));
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue} 85% 66%)`;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 7, cy + r * 1.18); ctx.lineTo(cx + 7, cy + r * 1.18); ctx.lineTo(cx, cy + r * 1.08); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.14, r * 0.24, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1840';
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.05, Math.max(3, r * 0.07), 0, Math.PI * 2); ctx.arc(cx + r * 0.25, cy - r * 0.05, Math.max(3, r * 0.07), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1840'; ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.12, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  };

  // ================= Feelings Faces =================
  const FEEL = {
    happy: ['😄', 'Happy'], excited: ['🤩', 'Excited'], sad: ['😢', 'Sad'], angry: ['😠', 'Angry'],
    frustrated: ['😤', 'Frustrated'], scared: ['😨', 'Scared'], worried: ['😟', 'Worried'],
    surprised: ['😮', 'Surprised'], overwhelmed: ['😖', 'Overwhelmed']
  };
  const LOOKALIKE = [['angry', 'frustrated'], ['scared', 'worried', 'surprised'], ['happy', 'excited'], ['overwhelmed', 'worried', 'frustrated']];
  const SCENES = [
    { name: 'Pip', mood: 'frustrated', text: 'Pip worked hard on a tall block tower, and it fell down.', why: 'It is hard when something we worked on goes wrong.', hint: 'Look at the squished eyebrows and the wobbly mouth.',
      helps: [['Take 3 balloon breaths', 1, 'Yes! Slow breaths calm your body so you can try again.'], ['Ask a friend to help rebuild', 1, 'Great idea! Asking for help is a super skill.'], ['Kick the blocks everywhere', 0, 'Hmm, that could make things bigger, and someone could get hurt. Try another idea.']] },
    { name: 'Mo', mood: 'excited', text: 'It’s Mo’s birthday party, and there is a giant cake!', why: 'Fun things can make our bodies feel bouncy.', hint: 'Look at the huge smile and the sparkles.',
      helps: [['Do 5 jumping jacks to use the bouncy energy', 1, 'Yes! Moving helps bouncy energy go somewhere good.'], ['Tell a friend how happy you are', 1, 'Sharing happy feelings makes them even bigger!'], ['Grab all the cake first', 0, 'Hmm, the other friends want cake too. Try another idea.']] },
    { name: 'Bo', mood: 'overwhelmed', text: 'At the fair, the music is super loud and the lights keep flashing.', why: 'Too much noise and light can feel like too much all at once.', hint: 'Look at the swirly eyes and the wobbly mouth.',
      helps: [['Put on headphones or cover ears', 1, 'Yes! Making things quieter helps your brain feel safe.'], ['Find a quiet spot for a break', 1, 'Great choice. A break helps your body reset.'], ['Yell louder than the music', 0, 'Hmm, that makes everything even louder. Try another idea.']] },
    { name: 'Lu', mood: 'sad', text: 'Lu’s best friend moved to a town far away.', why: 'Missing someone can make us feel sad, and that is okay.', hint: 'Look at the tears and the frown.',
      helps: [['Talk to a grown-up about it', 1, 'Yes! Talking about sad feelings makes them lighter.'], ['Draw a picture to send her friend', 1, 'What a kind idea. Friends can stay friends from far away.'], ['Hide and never tell anyone', 0, 'Keeping big feelings inside can make them heavier. Try another idea.']] },
    { name: 'Tika', mood: 'angry', text: 'Someone cut in front of Tika in line for the slide.', why: 'It feels unfair when someone takes our turn.', hint: 'Look at the eyebrows pointing down and the steam!',
      helps: [['Say “Excuse me, it’s my turn”', 1, 'Yes! Using calm words is strong and brave.'], ['Tell a grown-up what happened', 1, 'Good thinking. Grown-ups can help make it fair.'], ['Push them out of the way', 0, 'Pushing could hurt someone. Try another idea.']] },
    { name: 'Fizz', mood: 'worried', text: 'Tomorrow Fizz starts at a brand new school.', why: 'New things can make our tummies feel wobbly.', hint: 'Look at the eyebrows going up and the little sweat drop.',
      helps: [['Ask what the first day will be like', 1, 'Yes! Knowing what will happen makes new things less scary.'], ['Make a plan with a grown-up', 1, 'A plan is like a map. Great idea!'], ['Stay up all night thinking about it', 0, 'Our brains need sleep to feel brave. Try another idea.']] },
    { name: 'Rumble', mood: 'surprised', text: 'Rumble opened a box, and a toy jumped out!', why: 'Things we don’t expect can make us jump.', hint: 'Look at the round mouth and the eyebrows way up high.',
      helps: [['Take a breath and look again', 1, 'Yes! A breath helps your body catch up.'], ['Laugh and show a friend', 1, 'Surprises can be fun to share!'], ['Throw the box across the room', 0, 'Hmm, something could break. Try another idea.']] },
    { name: 'Nori', mood: 'scared', text: 'Nori heard loud thunder in the middle of the night.', why: 'Loud sounds in the dark can feel scary.', hint: 'Look at the tiny pupils, the round mouth and the sweat drop.',
      helps: [['Hug a favorite stuffy', 1, 'Yes! Cozy things help our bodies feel safe.'], ['Go get a grown-up', 1, 'Great idea. Grown-ups help us feel safe.'], ['Hide alone in the closet', 0, 'Being alone can make scared feelings bigger. Try another idea.']] }
  ];
  const F = { list: [], i: 0, phase: 'feel', tries: 0 };
  games.feel = F;
  F.start = function () {
    F.list = shuffle(SCENES).slice(0, 6); F.i = 0; F.load();
  };
  F.load = function () {
    const s = F.list[F.i]; F.phase = 'feel'; F.tries = 0;
    $('feelProg').textContent = _('Friend {i} of {n}', { i: F.i + 1, n: F.list.length });
    $('feelText').textContent = _(s.text);
    $('feelQ').textContent = _('How does {name} feel?', { name: s.name });
    $('feelNext').hidden = true;
    const avoid = new Set([s.mood]); LOOKALIKE.forEach(g => { if (g.includes(s.mood)) g.forEach(m => avoid.add(m)); });
    const pool = shuffle(Object.keys(FEEL).filter(m => !avoid.has(m))).slice(0, 2);
    const opts = shuffle([s.mood, ...pool]);
    const box = $('feelChoices'); box.innerHTML = '';
    opts.forEach(m => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice';
      b.innerHTML = `<span class="emo" aria-hidden="true">${FEEL[m][0]}</span>${_(FEEL[m][1])}`;
      b.onclick = () => F.pickFeel(m, b); box.append(b);
    });
    say(_(s.text) + ' ' + _('How does {name} feel?', { name: s.name }), 'neutral', 1);
  };
  F.pickFeel = function (m, btn) {
    if (F.phase !== 'feel') return;
    const s = F.list[F.i];
    if (m === s.mood) {
      btn.classList.add('right'); ding();
      F.phase = 'help';
      setTimeout(() => {
        $('feelQ').textContent = _('What could help {name}?', { name: s.name });
        const box = $('feelChoices'); box.innerHTML = '';
        shuffle(s.helps).forEach(([t, good, msg]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = _(t);
          b.onclick = () => {
            if (F.phase !== 'help') return;
            say(msg, good ? 'happy' : 'neutral');
            if (good) { b.classList.add('right'); ding(); F.phase = 'done'; $('feelNext').hidden = false; $('feelNext').textContent = _(F.i + 1 < F.list.length ? 'Next friend →' : 'Finish ★'); $('feelNext').focus(); }
            else { b.classList.add('nope', 'wiggle'); b.disabled = true; boop(); }
          };
          box.append(b);
        });
      }, 900);
      say(_('Yes! {name} feels {feeling}.', { name: s.name, feeling: _(FEEL[m][1]).toLowerCase() }) + ' ' + _(s.why), 'happy', 1);
    } else {
      btn.classList.add('nope', 'wiggle'); btn.disabled = true; boop();
      say(_('Hmm, look again.') + ' ' + _(s.hint), 'neutral', 1);
    }
  };
  $('feelNext').onclick = () => {
    F.i++;
    if (F.i < F.list.length) F.load();
    else award('feel', 'Feelings detective!', 'You named 6 feelings and found helpful ideas for every friend.');
  };
  F.draw = function (t, seed) {
    const s = F.list[F.i]; if (!s) return;
    const { ctx, w, h } = fitCanvas($('faceCv'));
    ctx.clearRect(0, 0, w, h);
    const f = friendBy(s.name);
    const showMood = F.phase === 'done' ? 'happy' : s.mood;
    drawFuzzy(ctx, w / 2, h * 0.6, Math.min(w, h) * 0.27, { hue: f.hue, eyes: f.eyes, mood: showMood, t, seed, look: [w / 2, h * 0.9], tilt: Math.sin(t * 1.2) * 0.04 });
    ctx.fillStyle = '#2b2463'; ctx.font = '600 18px Fredoka, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.name, w / 2, h - 6);
  };

  // ================= Gold Star Catch =================
  const COLORS = [['#ff7ab6', 'pink'], ['#49b8ff', 'blue'], ['#4fd18b', 'green'], ['#9d7bff', 'purple']];
  const G = { stars: [], got: 0, goal: 15, light: 'go', next: 0, redUntil: 0, tappedRed: false, waits: 0, done: false, w: 600, h: 380, lastWrong: 0 };
  games.focus = G;
  G.mk = function (gold) {
    const sp = P.calm ? 0.35 : 0.7;
    const a = rand(0, Math.PI * 2);
    const col = COLORS[(Math.random() * COLORS.length) | 0];
    return { x: rand(40, G.w - 40), y: rand(40, G.h - 40), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(22, 30), gold, col: col[0], cname: col[1], rot: rand(0, 6), wig: 0, pop: 0 };
  };
  G.start = function () {
    const r = $('focusCv').getBoundingClientRect(); G.w = r.width || 600; G.h = r.height || 380;
    Object.assign(G, { got: 0, waits: 0, done: false, light: 'go', tappedRed: false });
    G.stars = []; for (let i = 0; i < 8; i++) G.stars.push(G.mk(i < 3));
    G.next = performance.now() + rand(7000, 9500);
    $('goldCount').textContent = 0; $('goldGoal').textContent = G.goal; setLight();
    say('Tap only the gold stars. If the light turns red, freeze and wait!', 'happy');
  };
  function setLight() { $('light').classList.toggle('red', G.light === 'red'); $('lightText').textContent = _(G.light === 'red' ? 'Freeze!' : 'Go!'); }
  $('focusCv').addEventListener('pointerdown', e => {
    if (screen !== 'focus' || G.done) return;
    const r = $('focusCv').getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    if (G.light === 'red') { if (!G.tappedRed) { G.tappedRed = true; boop(); say('Red means freeze. Hands still… wait for green.', 'calm'); } return; }
    let best = null, bd = 1e9;
    for (const s of G.stars) { const d = Math.hypot(s.x - x, s.y - y); if (d < s.r * 1.35 && d < bd && !s.pop) { bd = d; best = s; } }
    if (!best) return;
    if (best.gold) {
      best.pop = 1; G.got++; $('goldCount').textContent = G.got; tone(600 + G.got * 20, 0.12);
      if (G.got >= G.goal) { G.done = true; setTimeout(() => award('focus', 'Super focus!', G.waits === 1 ? _('You caught {g} gold stars and froze on red 1 time.', { g: G.goal }) : _('You caught {g} gold stars and froze on red {n} times.', { g: G.goal, n: G.waits }), 1), 500); }
      else if (G.got % 5 === 0) say(_('{n} gold stars! Keep looking carefully.', { n: G.got }), 'excited', 1);
    } else {
      best.wig = 1; boop();
      const now = performance.now();
      if (now - G.lastWrong > 1500) { G.lastWrong = now; say(_('That one is {color}. Stop and look for gold!', { color: _(best.cname) }), 'neutral', 1); }
    }
  });
  G.update = function (dt, now) {
    const r = $('focusCv').getBoundingClientRect(); if (r.width) { G.w = r.width; G.h = r.height; }
    if (G.done) return;
    if (G.light === 'go' && now > G.next) { G.light = 'red'; G.redUntil = now + 3200; G.tappedRed = false; setLight(); say('Freeze! Wait for the green light.', 'surprised'); }
    else if (G.light === 'red' && now > G.redUntil) {
      G.light = 'go'; G.next = now + rand(7000, 11000); setLight();
      if (!G.tappedRed) { G.waits++; ding(); say('Great waiting! Green light, go!', 'happy'); } else say('Green light. Go!', 'happy');
    }
    const k = dt / 16.7;
    for (let i = G.stars.length - 1; i >= 0; i--) {
      const s = G.stars[i];
      if (s.pop) { s.pop += 0.08 * k; if (s.pop > 2) { G.stars[i] = G.mk(G.stars.filter(q => q.gold && !q.pop).length < 3 || Math.random() < 0.3); } continue; }
      if (G.light === 'go') { s.x += s.vx * k; s.y += s.vy * k; s.rot += 0.01 * k; }
      if (s.x < s.r || s.x > G.w - s.r) { s.vx *= -1; s.x = clamp(s.x, s.r, G.w - s.r); }
      if (s.y < s.r || s.y > G.h - s.r) { s.vy *= -1; s.y = clamp(s.y, s.r, G.h - s.r); }
      s.wig *= 0.9;
    }
  };
  G.draw = function (t) {
    const { ctx, w, h } = fitCanvas($('focusCv'));
    ctx.clearRect(0, 0, w, h);
    if (G.light === 'red') { ctx.fillStyle = 'rgba(255, 93, 108, 0.08)'; ctx.fillRect(0, 0, w, h); }
    for (const s of G.stars) {
      const sc = s.pop ? 1 + s.pop * 0.6 : 1, a = s.pop ? Math.max(0, 1 - s.pop / 2) : 1;
      const wx = Math.sin(t * 40) * s.wig * 6;
      ctx.globalAlpha = a;
      if (s.gold) { ctx.fillStyle = 'rgba(255, 201, 60, 0.25)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.3 * sc, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = s.gold ? '#ffc93c' : s.col;
      starPath(ctx, s.x + wx, s.y, s.r * sc, s.rot); ctx.fill();
      ctx.strokeStyle = s.gold ? '#d99b00' : 'rgba(43,36,99,.25)'; ctx.lineWidth = 2; ctx.stroke();
      if (!s.pop) {
        ctx.fillStyle = '#2a1840';
        ctx.beginPath(); ctx.arc(s.x + wx - s.r * 0.18, s.y, s.r * 0.08, 0, Math.PI * 2); ctx.arc(s.x + wx + s.r * 0.18, s.y, s.r * 0.08, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  // ================= First, Then =================
  const ROUTINES = [
    { goal: 'wash our hands', title: 'Wash your hands', steps: [['💧', 'Turn on the water'], ['🧴', 'Add some soap'], ['👐', 'Scrub while you sing'], ['💦', 'Rinse the bubbles off'], ['🧻', 'Dry your hands']] },
    { goal: 'brush our teeth', title: 'Brush your teeth', steps: [['🪥', 'Put toothpaste on the brush'], ['😁', 'Brush the top and bottom'], ['💦', 'Spit in the sink'], ['🚰', 'Rinse the brush']] },
    { goal: 'get ready for bed', title: 'Get ready for bed', steps: [['🛁', 'Take a bath'], ['👕', 'Put on pajamas'], ['🪥', 'Brush your teeth'], ['📖', 'Read a story'], ['💡', 'Lights off, sleepy time']] },
    { goal: 'plant a seed', title: 'Plant a seed', steps: [['🕳️', 'Dig a little hole'], ['🌰', 'Drop in the seed'], ['🪣', 'Cover it with soil'], ['💧', 'Give it water']] },
    { goal: 'get dressed', title: 'Get dressed', steps: [['🩲', 'Put on underwear'], ['👖', 'Put on pants'], ['🧦', 'Put on socks'], ['👟', 'Put on shoes']] }
  ];
  const TAGS = { 4: ['First', 'Next', 'Then', 'Last'], 5: ['First', 'Next', 'Then', 'After that', 'Last'] };
  const T = { queue: [], ri: 0, next: 0 };
  games.steps = T;
  T.start = function () { T.queue = shuffle(ROUTINES).slice(0, 3); T.ri = 0; T.load(); };
  T.load = function () {
    const r = T.queue[T.ri]; T.next = 0;
    $('stepsGoal').textContent = _('Mission: {title}. Tap the steps in the right order.', { title: _(r.title) });
    $('stepsProg').textContent = _('Mission {i} of {n}', { i: T.ri + 1, n: T.queue.length });
    $('stepsNext').hidden = true;
    const tags = TAGS[r.steps.length];
    $('slots').innerHTML = r.steps.map((s0, i) => `<div class="slot" data-slot="${i}"><span class="tag">${_(tags[i])}</span><span class="what"></span></div>`).join('');
    const box = $('stepCards'); box.innerHTML = '';
    shuffle(r.steps.map((s, i) => [s, i])).forEach(([[emo, txt], idx]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice card-step';
      b.innerHTML = `<span class="emo" aria-hidden="true">${emo}</span><span>${_(txt)}</span>`;
      b.onclick = () => T.tap(idx, b); box.append(b);
    });
    say(_('Let’s {goal}! What do we do first?', { goal: _(r.goal) }), 'happy', 1);
  };
  T.tap = function (idx, btn) {
    const r = T.queue[T.ri];
    if (idx === T.next) {
      const slot = document.querySelector(`[data-slot="${idx}"]`);
      slot.classList.add('filled'); slot.querySelector('.what').innerHTML = `<span aria-hidden="true">${r.steps[idx][0]}</span>${_(r.steps[idx][1])}`;
      btn.remove(); tone(500 + idx * 70, 0.14); T.next++;
      if (T.next === r.steps.length) {
        say(_('You did it! First: {a}. Last: {b}.', { a: _(r.steps[0][1]), b: _(r.steps[r.steps.length - 1][1]) }), 'excited', 1);
        zib.cheerUntil = performance.now() + 1500;
        $('stepsNext').hidden = false; $('stepsNext').textContent = _(T.ri + 1 < T.queue.length ? 'Next mission →' : 'Finish ★'); $('stepsNext').focus();
      } else say(TAGS[r.steps.length][T.next] === 'Last' ? 'Great! What comes last?' : 'Great! What comes next?', 'happy');
    } else {
      btn.classList.remove('wiggle'); void btn.offsetWidth; btn.classList.add('wiggle'); boop();
      if (T.next === 0) say('Not yet! Think about what we do first.', 'neutral'); else say(_('Not yet. We just did: {step}. What comes after that?', { step: _(r.steps[T.next - 1][1]) }), 'neutral', 1);
    }
  };
  $('stepsNext').onclick = () => {
    T.ri++;
    if (T.ri < T.queue.length) T.load();
    else award('steps', 'Mission complete!', 'You put 3 everyday routines in order.');
  };

  // shared "press and hold" helper (mouse, touch and keyboard)
  function bindHold(btn, set) {
    btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); set(true); btn.classList.add('down'); });
    const up = () => { set(false); btn.classList.remove('down'); };
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); btn.classList.add('down'); } });
    btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
  }

  // ================= Squeeze & Melt =================
  const SQ_PARTS = [
    ['Squeeze your hands into tight fists, like squeezing lemons!', 'Let go… let your fingers flop like noodles.'],
    ['Lift your shoulders up to your ears, like a turtle hiding!', 'Drop them down… melt like ice cream.'],
    ['Scrunch up your face like you smelled stinky socks!', 'Let your face go soft and smooth.'],
    ['Make your tummy hard like a rock!', 'Let it go soft and squishy, like a pillow.'],
    ['Curl your toes tight, like a bird holding a branch!', 'Let your toes go loose and wiggly.']
  ];
  const Q = { state: 'ready', s: 0, i: 0, holding: false, warned: false };
  games.squeeze = Q;
  bindHold($('sqBtn'), v => { Q.holding = v; });
  Q.start = function () { Object.assign(Q, { state: 'ready', s: 0, i: 0, holding: false, warned: false }); $('sqBtn').hidden = false; Q.intro(); };
  Q.intro = function () {
    const p = SQ_PARTS[Q.i];
    $('sqPart').textContent = _(p[0]);
    $('sqDots').innerHTML = SQ_PARTS.map((_, k) => `<i class="${k < Q.i ? 'on' : ''}"></i>`).join('');
    say(_(p[0]) + ' ' + _('Hold the button while you squeeze.'), 'happy', 1);
  };
  Q.update = function (dt) {
    const p = SQ_PARTS[Q.i];
    if (Q.state === 'ready') { Q.s = Math.max(0, Q.s - dt / 600); if (Q.holding) { Q.state = 'in'; Q.warned = false; } }
    else if (Q.state === 'in') {
      if (Q.holding) { Q.s += dt / 3000; if (Q.s >= 1) { Q.s = 1; Q.state = 'full'; ding(); say('Squeeeeeze… now let go!', 'happy'); } }
      else { Q.state = 'ready'; if (!Q.warned) { Q.warned = true; say('Keep squeezing until the bar is full!', 'happy'); } }
    } else if (Q.state === 'full') { if (!Q.holding) { Q.state = 'melt'; say(p[1], 'calm'); } }
    else if (Q.state === 'melt') {
      Q.s -= dt / 3500;
      if (Q.s <= 0) {
        Q.s = 0; Q.i++; tone(440 + Q.i * 60, 0.25);
        if (Q.i >= SQ_PARTS.length) { Q.state = 'done'; $('sqBtn').hidden = true; award('squeeze', 'Melty master!', 'You squeezed and relaxed 5 body parts. Your body knows how to let go of tight feelings.'); }
        else { Q.state = 'ready'; Q.intro(); }
      }
    }
    $('sqMeter').style.width = (Q.s * 100) + '%';
    $('sqBtn').textContent = _({ ready: 'Hold to squeeze', in: 'Squeezing…', full: 'Let go to melt', melt: 'Melting…', done: '' }[Q.state]);
  };
  Q.draw = function (t, seed) {
    const { ctx, w, h } = fitCanvas($('sqCv'));
    ctx.clearRect(0, 0, w, h);
    const sq = Q.state === 'in' || Q.state === 'full';
    const s = Q.s, f = FRIENDS[2];
    const shake = sq && !P.calm ? rand(-1, 1) * s * 2.5 : 0;
    ctx.save();
    ctx.translate(w / 2 + shake, h * 0.6 + s * 12);
    if (sq) ctx.scale(1 + 0.2 * s, 1 - 0.24 * s); else ctx.scale(1 + 0.08 * s, 1 - 0.1 * s);
    drawFuzzy(ctx, 0, 0, Math.min(w, h) * 0.26, {
      hue: f.hue, eyes: f.eyes, mood: sq ? 'neutral' : 'calm', blink: sq ? Math.min(0.95, s * 1.2) : 0,
      t, seed, tilt: Q.state === 'melt' ? Math.sin(t * 2) * 0.08 : 0, look: [w / 2, h]
    });
    ctx.restore();
  };

  // ================= Copy Cat Lights =================
  const PAD_TONES = [392, 494, 587, 659];
  const pads = Array.from(document.querySelectorAll('.pad'));
  const C = { seq: [], pos: 0, round: 0, goal: 6, busy: true, token: 0 };
  games.copy = C;
  const setPads = on => pads.forEach(p => { p.disabled = !on; });
  function flashPad(i) { const el = pads[i]; el.classList.add('lit'); tone(PAD_TONES[i], 0.3, 'sine', 0.05); setTimeout(() => el.classList.remove('lit'), 430); }
  const later = (fn, ms) => { const tk = C.token; setTimeout(() => { if (tk === C.token && screen === 'copy') fn(); }, ms); };
  C.start = function () { C.token++; C.round = 0; C.next(); };
  C.next = function () {
    const len = Math.min(5, 2 + Math.floor(C.round / 1.5));
    C.seq = Array.from({ length: len }, () => (Math.random() * 4) | 0);
    $('copyProg').textContent = _('Round {i} of {n}', { i: C.round + 1, n: C.goal });
    C.play();
  };
  C.play = function () {
    C.busy = true; setPads(false);
    $('copyStatus').textContent = _('Zib’s turn: watch!');
    say('My turn! Watch the lights.', 'happy');
    const gap = P.calm ? 950 : 750;
    C.seq.forEach((p, i) => later(() => flashPad(p), 1100 + i * gap));
    later(() => { C.busy = false; C.pos = 0; setPads(true); $('copyStatus').textContent = _('Your turn!'); say('Your turn! Tap them in the same order.', 'happy'); }, 1100 + C.seq.length * gap + 150);
  };
  pads.forEach((el, i) => el.addEventListener('click', () => {
    if (C.busy) return;
    flashPad(i);
    if (i === C.seq[C.pos]) {
      C.pos++;
      if (C.pos === C.seq.length) {
        C.busy = true; setPads(false); C.round++;
        if (C.round >= C.goal) later(() => award('copy', 'Copy cat champ!', 'You watched, waited for your turn, and copied 6 light patterns.'), 600);
        else { $('copyStatus').textContent = _('You got it!'); say('You remembered it! Great turn-taking.', 'excited'); later(C.next, 1600); }
      }
    } else {
      C.busy = true; setPads(false); boop();
      $('copyStatus').textContent = _('Let’s watch again');
      say('Oops, that’s okay! Let’s watch it again.', 'neutral');
      later(C.play, 1400);
    }
  }));

  // ================= Kind Words =================
  const KIND = [
    { name: 'Mo', mood: 'worried', text: 'Mo walks over and asks, “Can I play too?”', opts: [['“Sure, you can play with us!”', 1, 'Yes! Now Mo feels welcome.'], ['“No, go away.”', 0, 'Hmm, that could hurt Mo’s feelings. Try another idea.'], ['Pretend you didn’t hear', 0, 'Ignoring can make a friend feel invisible. Try another idea.']] },
    { name: 'Lu', mood: 'sad', text: 'You bumped into Lu by accident, and her books fell down.', opts: [['“Sorry! Let me help you pick them up.”', 1, 'Yes! Saying sorry and helping fixes things.'], ['“Not my fault!”', 0, 'Even accidents need a sorry. Try another idea.'], ['Laugh and walk away', 0, 'Hmm, that could make Lu feel worse. Try another idea.']] },
    { name: 'Pip', mood: 'neutral', text: 'Pip is using the red crayon, and you want a turn.', opts: [['“Can I use the red crayon when you’re done?”', 1, 'Yes! Asking and waiting is fair for everyone.'], ['Grab it out of Pip’s hand', 0, 'Grabbing can start a fight. Try another idea.'], ['Yell “GIVE IT!”', 0, 'Yelling can scare friends. Try another idea.']] },
    { name: 'Tika', mood: 'excited', text: 'Tika shows you a picture she drew.', opts: [['“Cool! I like the colors.”', 1, 'Yes! Kind words make friends glow.'], ['“That’s ugly.”', 0, 'Ouch, that could hurt. Try another idea.'], ['Walk away without saying anything', 0, 'Tika might think you don’t care. Try another idea.']] },
    { name: 'Bo', mood: 'sad', text: 'Bo is sitting all alone and looks sad.', opts: [['“Are you okay? Want to sit with me?”', 1, 'Yes! Checking on a friend is so kind.'], ['Point and laugh', 0, 'That could make Bo feel even sadder. Try another idea.'], ['Tell everyone Bo is crying', 0, 'Bo might feel embarrassed. Try another idea.']] },
    { name: 'Fizz', mood: 'happy', text: 'Fizz gives you a present!', opts: [['“Thank you, Fizz!”', 1, 'Yes! Saying thank you shows you care.'], ['“I wanted something else.”', 0, 'Hmm, that could hurt Fizz’s feelings. Try another idea.'], ['Toss it on the floor', 0, 'Fizz worked hard on that present. Try another idea.']] },
    { name: 'Rumble', mood: 'happy', text: 'Rumble says “Hi!” to you at the park.', opts: [['Say “Hi!” back or give a wave', 1, 'Yes! A hello or a wave both work great.'], ['Shout “BOO!”', 0, 'That might give Rumble a fright. Try another idea.'], ['Run away fast', 0, 'Rumble might feel sad. Try another idea.']] },
    { name: 'Nori', mood: 'frustrated', text: 'Everyone is playing tag, but you want to play blocks.', opts: [['“Can we play blocks next?”', 1, 'Yes! Asking for a turn to choose is fair.'], ['“Tag is dumb!”', 0, 'Hmm, that could upset your friends. Try another idea.'], ['Stomp off and slam the door', 0, 'That makes big feelings bigger. Try another idea.']] }
  ];
  const K = { list: [], i: 0, done: false };
  games.kind = K;
  K.start = function () { K.list = shuffle(KIND).slice(0, 6); K.i = 0; K.load(); };
  K.load = function () {
    const s = K.list[K.i]; K.done = false;
    $('kindProg').textContent = _('Friend {i} of {n}', { i: K.i + 1, n: K.list.length });
    $('kindText').textContent = _(s.text);
    $('kindNext').hidden = true;
    const box = $('kindChoices'); box.innerHTML = '';
    shuffle(s.opts).forEach(([txt, good, msg]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = _(txt);
      b.onclick = () => {
        if (K.done) return;
        say(msg, good ? 'happy' : 'neutral');
        if (good) { b.classList.add('right'); ding(); K.done = true; $('kindNext').hidden = false; $('kindNext').textContent = _(K.i + 1 < K.list.length ? 'Next friend →' : 'Finish ★'); $('kindNext').focus(); }
        else { b.classList.add('nope', 'wiggle'); b.disabled = true; boop(); }
      };
      box.append(b);
    });
    say(_(s.text) + ' ' + _('What could you say or do?'), 'neutral', 1);
  };
  $('kindNext').onclick = () => { K.i++; if (K.i < K.list.length) K.load(); else award('kind', 'Kindness star!', 'You found kind words for 6 friends.'); };
  K.draw = function (t, seed) {
    const s = K.list[K.i]; if (!s) return;
    const { ctx, w, h } = fitCanvas($('kindCv'));
    ctx.clearRect(0, 0, w, h);
    const f = friendBy(s.name);
    drawFuzzy(ctx, w / 2, h * 0.6, Math.min(w, h) * 0.27, { hue: f.hue, eyes: f.eyes, mood: K.done ? 'excited' : s.mood, t, seed, look: [w / 2, h * 0.9], tilt: Math.sin(t * 1.2) * 0.04 });
    ctx.fillStyle = '#2b2463'; ctx.font = '600 18px Fredoka, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.name, w / 2, h - 6);
  };

  // ================= Time to Switch =================
  const ACTS = [
    { name: 'Bubbles', intro: 'Pop the bubbles! Tap them.', bye: 'Bye-bye, bubbles!' },
    { name: 'Painting', intro: 'Paint with your finger! Drag to draw rainbows.', bye: 'Bye-bye, painting!' },
    { name: 'Star catching', intro: 'Tap the falling stars to catch them!', bye: 'Bye-bye, stars!' }
  ];
  const SW = { i: 0, t: 0, dur: 20000, state: 'play', items: [], strokes: [], w1: false, w2: false, drawing: null, w: 600, h: 340 };
  games.switch = SW;
  SW.start = function () { SW.i = 0; SW.begin(); };
  SW.begin = function () {
    Object.assign(SW, { state: 'play', t: 0, items: [], strokes: [], w1: false, w2: false, drawing: null });
    const a = ACTS[SW.i], n = ACTS[SW.i + 1];
    $('swFirst').textContent = _(a.name);
    $('swThen').textContent = _(n ? n.name : 'Get a star!');
    $('swReady').hidden = true;
    $('swTimer').classList.remove('soon');
    say(_('First {a}, then {b}.', { a: _(a.name).toLowerCase(), b: n ? _(n.name).toLowerCase() : _('a star') }) + ' ' + _(a.intro), 'happy', 1);
  };
  $('swReady').onclick = () => { SW.i++; if (SW.i < ACTS.length) SW.begin(); else award('switch', 'Switch star!', 'You stopped when it was time and switched 3 times. Switching is hard, and you did it!'); };
  function swPos(e) { const r = $('swCv').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  $('swCv').addEventListener('pointerdown', e => {
    if (screen !== 'switch' || SW.state !== 'play') return;
    const [x, y] = swPos(e);
    if (SW.i === 1) { $('swCv').setPointerCapture?.(e.pointerId); SW.drawing = { hue: rand(0, 360), pts: [[x, y]] }; SW.strokes.push(SW.drawing); return; }
    let best = null, bd = 1e9;
    for (const it of SW.items) { const d = Math.hypot(it.x - x, it.y - y); if (d < it.r * 1.4 && d < bd && !it.pop) { bd = d; best = it; } }
    if (best) { best.pop = 1; tone(500 + rand(0, 300), 0.1); }
  });
  $('swCv').addEventListener('pointermove', e => { if (SW.drawing) { SW.drawing.pts.push(swPos(e)); if (SW.drawing.pts.length > 400) SW.drawing.pts.shift(); } });
  window.addEventListener('pointerup', () => { SW.drawing = null; });
  SW.update = function (dt) {
    const r = $('swCv').getBoundingClientRect(); if (r.width) { SW.w = r.width; SW.h = r.height; }
    const k = dt / 16.7;
    if (SW.state === 'play') {
      SW.t += dt;
      const left = SW.dur - SW.t;
      if (left < 8000 && !SW.w1) { SW.w1 = true; $('swTimer').classList.add('soon'); say('Soon it will be time to switch. Keep playing a little more!', 'calm'); }
      if (left < 3000 && !SW.w2) { SW.w2 = true; say('Almost time…', 'calm'); }
      if (left <= 0) {
        SW.state = 'switch'; SW.drawing = null;
        const bye = ACTS[SW.i].bye;
        $('swReady').hidden = false; $('swReady').textContent = _('{bye} I’m ready', { bye: _(bye) }); $('swReady').focus();
        say(_('Time to switch! Take a big breath and say “{bye}” Then tap the button.', { bye: _(bye) }), 'calm', 1);
      }
      // spawn toys
      if (SW.i !== 1 && SW.items.filter(i => !i.pop).length < 7) {
        if (SW.i === 0) SW.items.push({ x: rand(30, SW.w - 30), y: SW.h + 30, vy: -rand(0.6, 1.3) * (P.calm ? 0.6 : 1), r: rand(20, 34), hue: rand(0, 360), pop: 0, ph: rand(0, 6) });
        else SW.items.push({ x: rand(30, SW.w - 30), y: -30, vy: rand(0.8, 1.6) * (P.calm ? 0.6 : 1), r: rand(18, 26), hue: rand(40, 55), pop: 0, ph: rand(0, 6), rot: rand(0, 6) });
      }
      for (let i = SW.items.length - 1; i >= 0; i--) {
        const it = SW.items[i];
        if (it.pop) { it.pop += 0.1 * k; if (it.pop > 2) SW.items.splice(i, 1); continue; }
        it.y += it.vy * k; it.ph += 0.03 * k;
        if (it.y < -50 || it.y > SW.h + 50) SW.items.splice(i, 1);
      }
    }
    $('swTimer').style.width = Math.max(0, (1 - SW.t / SW.dur) * 100) + '%';
  };
  SW.draw = function (t) {
    const { ctx, w, h } = fitCanvas($('swCv'));
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of SW.strokes) {
      if (s.pts.length < 2) continue;
      ctx.lineWidth = 14;
      for (let i = 1; i < s.pts.length; i++) {
        ctx.strokeStyle = `hsl(${(s.hue + i * 4) % 360} 90% 62%)`;
        ctx.beginPath(); ctx.moveTo(s.pts[i - 1][0], s.pts[i - 1][1]); ctx.lineTo(s.pts[i][0], s.pts[i][1]); ctx.stroke();
      }
    }
    for (const it of SW.items) {
      const a = it.pop ? Math.max(0, 1 - it.pop / 2) : 1, sc = it.pop ? 1 + it.pop * 0.5 : 1;
      ctx.globalAlpha = a;
      if (SW.i === 0) {
        const x = it.x + Math.sin(it.ph) * 8;
        ctx.fillStyle = `hsla(${it.hue} 90% 70% / .35)`; ctx.strokeStyle = `hsl(${it.hue} 80% 60%)`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, it.y, it.r * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(x - it.r * 0.35, it.y - it.r * 0.35, it.r * 0.18, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#ffc93c'; starPath(ctx, it.x, it.y, it.r * sc, it.rot + it.ph); ctx.fill();
        ctx.strokeStyle = '#d99b00'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (SW.i === 1 && SW.strokes.length === 0 && SW.state === 'play') {
      ctx.fillStyle = '#8a84b8'; ctx.font = '600 22px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(_('Drag your finger to paint!'), w / 2, h / 2);
    }
    if (SW.state === 'switch') {
      ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2b2463'; ctx.font = '650 30px Fredoka, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(_('Time to switch!'), w / 2, h / 2 - 6);
      ctx.font = '500 19px Fredoka, sans-serif'; ctx.fillStyle = '#5d5694';
      ctx.fillText(_('Take a big breath first'), w / 2, h / 2 + 26);
    }
  };

  // ================= Zib on yarn strings =================
  const zibCv = $('zibCv');
  const SEG = 10, NS = 9;
  const ropes = Array.from({ length: NS }, (_, i) => ({ u: i / (NS - 1) - 0.5, hue: i / NS * 360, rest: rand(1, 1.12), w: rand(2, 3.2),
    pts: Array.from({ length: SEG + 1 }, () => ({ x: 100, y: 60, px: 100, py: 60 })) }));
  const ptr = { x: null, y: null };
  window.addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  let zx = null, zvx = 0, ztilt = 0;

  function drawZib(t, now, seed) {
    const { ctx, w, h } = fitCanvas(zibCv);
    ctx.clearRect(0, 0, w, h);
    const R = w < 520 ? 30 : 38;
    const baseX = clamp(w * 0.13, 58, 150);
    sayEl.style.left = (baseX + R + 34) + 'px';
    const br = zibCv.getBoundingClientRect();
    const px = ptr.x === null ? baseX : ptr.x - br.left, py = ptr.y === null ? h : ptr.y - br.top;
    const calmK = P.calm ? 0.4 : 1;
    const targetX = baseX + clamp((px - baseX) * 0.08, -26, 26) + Math.sin(t * 0.8) * 8 * calmK;
    if (zx === null) zx = targetX;
    const nx = lerp(zx, targetX, 0.06); zvx = lerp(zvx, nx - zx, 0.2); zx = nx;
    ztilt = lerp(ztilt, clamp(-zvx * 0.25, -0.3, 0.3) + Math.sin(t * 1.6) * 0.05 * calmK, 0.1);
    const cheer = now < zib.cheerUntil;
    const bob = cheer && !P.calm ? -Math.abs(Math.sin(t * 9)) * 14 : Math.sin(t * 1.4) * 4 * calmK;
    const zy = h * 0.6 + bob;
    const scale = 1 + zib.breath * 0.22;

    // control bar
    const barY = 12, barW = R * 3.4;
    const g = ctx.createLinearGradient(zx - barW / 2, 0, zx + barW / 2, 0);
    ['#ff5d73', '#ff9f43', '#ffd93d', '#4ade80', '#38bdf8', '#a78bfa'].forEach((c, i) => g.addColorStop(i / 5, c));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(zx - barW / 2, barY - 6, barW, 12, 6) : ctx.rect(zx - barW / 2, barY - 6, barW, 12); ctx.fill();

    // ropes
    ctx.lineCap = 'round';
    for (const r of ropes) {
      const ax = zx + r.u * barW * 0.85, ay = barY;
      const ex = zx + r.u * R * 1.3 * scale, ey = zy - R * 0.7 * scale;
      const Pt = r.pts;
      for (let k = 1; k < SEG; k++) { const p = Pt[k]; const vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 0.15; }
      Pt[0].x = ax; Pt[0].y = ay; Pt[SEG].x = ex; Pt[SEG].y = ey;
      const rest = Math.hypot(ex - ax, ey - ay) / SEG * 1.06 * r.rest;
      for (let it = 0; it < 4; it++) {
        for (let k = 0; k < SEG; k++) {
          const a = Pt[k], b = Pt[k + 1]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, df = (d - rest) / d * 0.5;
          if (k !== 0) { a.x += dx * df; a.y += dy * df; } if (k + 1 !== SEG) { b.x -= dx * df; b.y -= dy * df; }
        }
        Pt[0].x = ax; Pt[0].y = ay; Pt[SEG].x = ex; Pt[SEG].y = ey;
      }
      ctx.strokeStyle = `hsl(${(r.hue + t * 30) % 360} 90% 66%)`; ctx.lineWidth = r.w;
      ctx.beginPath(); ctx.moveTo(Pt[0].x, Pt[0].y);
      for (let k = 1; k < SEG; k++) ctx.quadraticCurveTo(Pt[k].x, Pt[k].y, (Pt[k].x + Pt[k + 1].x) / 2, (Pt[k].y + Pt[k + 1].y) / 2);
      ctx.lineTo(Pt[SEG].x, Pt[SEG].y); ctx.stroke();
    }

    const talking = now < zib.talkUntil;
    const talk = talking ? (0.35 + 0.35 * Math.sin(t * 16)) : 0;
    let blink = 0; const bp = (t % 4.2); if (bp < 0.14) blink = bp < 0.07 ? bp / 0.07 : (0.14 - bp) / 0.07;
    const lk = charLook();
    drawFuzzy(ctx, zx, zy, R * (lk.big || 1), {
      hue: lk.rainbow ? (t * 20) % 360 : lk.hue, rainbow: !!lk.rainbow, eyes: lk.eyes, mood: cheer ? 'excited' : zib.mood, talk, blink,
      happyEyes: cheer, tilt: ztilt, seed, t, scale, look: [px, py]
    });
  }

  // ================= title screen: "let's play!" with the puppet on yarn strings =================
  const bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
  const title = $('title'), tBack = $('tBack'), tFront = $('tFront'), tBtn = $('tCta'), tLabel = $('tLabel');
  let titleOn = true;
  const TS = { ptr: { x: 0, y: 0, active: false }, pressed: 0, follow: 0, tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, sc: 1,
    prevX: null, velX: 0, tilt: 0, mouth: 0, cheerUntil: 0, leaving: false, nextFloat: 0, box: { cx: 0, cy: 0, w: 0, h: 0 } };
  const TSEG = 12;
  const tStrands = Array.from({ length: 18 }, (_, i) => {
    const u = i / 17 - 0.5;
    return { u, ua: u + rand(-0.06, 0.06), ue: u + rand(-0.1, 0.1), rest: rand(0.98, 1.16), width: rand(2, 3.6), hue: i / 18 * 360,
      lag: rand(0, 0.2), phase: rand(0, 6.28), pts: Array.from({ length: TSEG + 1 }, () => ({ x: innerWidth / 2, y: innerHeight / 2, px: innerWidth / 2, py: innerHeight / 2, jx: 0, jy: 0 })) };
  });
  const tParts = [];
  const tFriends = [{ fx: 0.11, f: FRIENDS[1], jump: 0, vy: 0, phase: 0 }, { fx: 0.31, f: FRIENDS[2], jump: 0, vy: 0, phase: 1.7 }, { fx: 0.88, f: FRIENDS[3], jump: 0, vy: 0, phase: 3.1 }];
  function tSetPtr(e) { const r = title.getBoundingClientRect(); TS.ptr.x = e.clientX - r.left; TS.ptr.y = e.clientY - r.top; TS.ptr.active = true; }
  title.addEventListener('pointermove', tSetPtr);
  title.addEventListener('pointerdown', e => { tSetPtr(e); if (tBtn.contains(e.target)) TS.pressed = 1; });
  title.addEventListener('pointerleave', () => { TS.ptr.active = false; });
  window.addEventListener('pointerup', () => { TS.pressed = 0; });
  tBtn.addEventListener('click', () => {
    if (TS.leaving) return;
    TS.leaving = true;
    audioCtx(); preloadVoice();
    const { cx, cy, h } = TS.box;
    for (const s of tStrands) for (let k = 1; k < TSEG; k++) { const p = s.pts[k]; p.px = p.x + (p.x - cx) * 0.08; p.py = p.y + (p.y - cy) * 0.08 + 3; }
    if (!P.calm) for (let i = 0; i < 60; i++) {
      const a = rand(-Math.PI, 0), sp = rand(3, 9);
      tParts.push({ x: cx, y: cy - h * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.22, rot: rand(0, 6), vr: rand(-0.3, 0.3), size: rand(4, 8), hue: rand(0, 360), life: 0, max: rand(70, 120), kind: Math.random() < 0.5 ? 'star' : 'confetti' });
    }
    tFriends.forEach(f => { f.vy = -rand(7, 10); });
    TS.cheerUntil = performance.now() + 2500;
    tLabel.textContent = _('yay, let’s go!');
    tLabel.style.transform = 'scale(1.12)'; setTimeout(() => { tLabel.style.transform = ''; }, 200);
    chime();
    setTimeout(() => title.classList.add('leaving'), P.calm ? 300 : 800);
    setTimeout(() => {
      title.hidden = true; titleOn = false; renderHub();
      say(_('Hi! I’m {name}. Pick a planet, and let’s practice together!', { name: charName() }), 'happy', 1);
    }, P.calm ? 1100 : 1700);
  });

  function titleFrame(now, seed) {
    const { ctx: bctx, w: W, h: H } = fitCanvas(tBack);
    const { ctx: fctx } = fitCanvas(tFront);
    if (!W || !H) return;
    const t = now / 1000, calm = P.calm || reduceMotion, ws = calm ? 0.3 : 1;
    const per = 60 / 70, ph = (t % per) / per;
    const bounce = (bump(ph, 0, 0.09) + bump(ph, 1, 0.09)) * (calm ? 0.35 : 1);
    if (!calm && (now | 0) % 5 === 0) for (const s of tStrands) for (const p of s.pts) { p.jx = rand(-0.6, 0.6); p.jy = rand(-0.6, 0.6); }

    // button placement
    const bw = tBtn.offsetWidth, bh = tBtn.offsetHeight;
    const hb = title.querySelector('.t-head').getBoundingClientRect().bottom - title.getBoundingClientRect().top;
    const cx = W / 2, cy = H < 520 ? Math.min(hb + bh * 0.5 + 16, H - bh * 0.5 - 12)   // phones held sideways: always below the voice buttons
      : clamp(Math.max(H * 0.46, hb + bh * 0.8 + 24), bh + 160, H - bh * 2.2);
    tBtn.style.left = (cx - bw / 2) + 'px'; tBtn.style.top = (cy - bh / 2) + 'px';

    // puppet follows the pointer, or dances under the button
    const ix = clamp(cx + Math.min(W * 0.26, 250) * Math.sin(t * 0.6 * ws), 50, W - 50);
    const iy = clamp(cy + bh * 0.5 + Math.min(H * 0.22, 150) + 30 * Math.sin(t * 2.4 * ws), cy + bh + 40, H - 110);
    TS.follow = lerp(TS.follow, TS.ptr.active ? 1 : 0, TS.ptr.active ? 0.22 : 0.04);
    const curX = TS.follow > 0.985 ? TS.ptr.x : lerp(ix, TS.ptr.x, TS.follow);
    const curY = TS.follow > 0.985 ? TS.ptr.y : lerp(iy, TS.ptr.y, TS.follow);

    const dx = curX - cx, dy = curY - cy;
    const hover = Math.abs(dx) < bw / 2 && Math.abs(dy) < bh / 2;
    TS.tx = lerp(TS.tx, clamp(dx * 0.05, -18, 18), 0.12); TS.ty = lerp(TS.ty, clamp(dy * 0.05, -18, 18), 0.12);
    TS.ry = lerp(TS.ry, clamp(dx / W * 36, -18, 18), 0.12); TS.rx = lerp(TS.rx, clamp(-dy / H * 36, -18, 18), 0.12);
    TS.rz = lerp(TS.rz, clamp(dx * 0.012, -6, 6), 0.1);
    TS.sc = lerp(TS.sc, TS.pressed && hover ? 0.93 : hover ? 1.05 : 1, 0.2);
    const sx = TS.sc * (1 + 0.05 * bounce), sy = TS.sc * (1 - 0.05 * bounce);
    tBtn.style.transform = `perspective(800px) translate(${TS.tx}px, ${TS.ty - bounce * 4}px) rotateX(${TS.rx}deg) rotateY(${TS.ry}deg) rotate(${TS.rz}deg) scale(${sx}, ${sy})`;
    const bcx = cx + TS.tx, bcy = cy + TS.ty;
    Object.assign(TS.box, { cx: bcx, cy: bcy, w: bw, h: bh });

    const R = clamp(bh * 0.62, 26, 52);
    if (TS.prevX === null) TS.prevX = curX;
    TS.velX = lerp(TS.velX, curX - TS.prevX, 0.25); TS.prevX = curX;
    TS.tilt = lerp(TS.tilt, clamp(TS.velX * 0.035, -0.45, 0.45) + Math.sin(t * 2.2 * ws) * 0.06, 0.2);
    const cheering = now < TS.cheerUntil;
    const near = clamp(1 - (Math.hypot(curX - bcx, curY - bcy) - bh) / (bh * 3), 0, 1);
    const chatter = calm ? 0 : Math.max(0, Math.sin(t * 9)) * 0.25 * (1 - near);
    TS.mouth = lerp(TS.mouth, cheering ? 1 : Math.max(near * 0.85, chatter), 0.25);

    // string anchors and physics
    let vx = curX - bcx, vy = curY - bcy; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    const hw = bw / 2 * 0.86, hh = bh / 2 * 0.6;
    const te = Math.min(Math.abs(vx) > 1e-4 ? hw / Math.abs(vx) : 1e9, Math.abs(vy) > 1e-4 ? hh / Math.abs(vy) : 1e9);
    const ex = bcx + vx * te, ey = bcy + vy * te, pxp = -vy, pyp = vx, spread = bw * 0.36;
    const slack = hover ? 1.06 : 1.14;
    for (const s of tStrands) {
      const ax = clamp(ex + pxp * s.ua * spread, bcx - hw, bcx + hw), ay = clamp(ey + pyp * s.ua * spread, bcy - hh, bcy + hh);
      const zx = curX - vx * R * 0.8 + pxp * s.ue * R * 1.3, zy = curY - vy * R * 0.8 + pyp * s.ue * R * 1.3;
      const Pt = s.pts;
      for (let k = 1; k < TSEG; k++) {
        const p = Pt[k]; const vxp = (p.x - p.px) * 0.9, vyp = (p.y - p.py) * 0.9; p.px = p.x; p.py = p.y;
        const sway = calm ? 0 : Math.sin(t * 2.6 + s.phase + k * 0.6) * 0.07;
        p.x += vxp + sway; p.y += vyp + 0.17;
      }
      Pt[0].x = ax; Pt[0].y = ay; Pt[TSEG].x = zx; Pt[TSEG].y = zy;
      const rest = Math.hypot(zx - ax, zy - ay) / TSEG * slack * s.rest;
      for (let it = 0; it < 5; it++) {
        for (let k = 0; k < TSEG; k++) {
          const a = Pt[k], b = Pt[k + 1]; const ddx = b.x - a.x, ddy = b.y - a.y, d = Math.hypot(ddx, ddy) || 1e-4, df = (d - rest) / d * 0.5;
          if (k !== 0) { a.x += ddx * df; a.y += ddy * df; } if (k + 1 !== TSEG) { b.x -= ddx * df; b.y -= ddy * df; }
        }
        Pt[0].x = ax; Pt[0].y = ay; Pt[TSEG].x = zx; Pt[TSEG].y = zy;
      }
    }

    // floating stars and bubbles
    if (now > TS.nextFloat && !calm) {
      tParts.push({ x: bcx + rand(-bw * 0.4, bw * 0.4), y: bcy - bh * 0.3, vx: rand(-0.3, 0.3), vy: rand(-1.3, -0.6), g: -0.004, rot: rand(0, 6), vr: rand(-0.04, 0.04), size: rand(4, 8), hue: rand(0, 360), life: 0, max: rand(140, 220), kind: Math.random() < 0.6 ? 'star' : 'bubble' });
      TS.nextFloat = now + rand(250, 600);
    }
    for (let i = tParts.length - 1; i >= 0; i--) {
      const p = tParts[i]; p.vy += p.g; p.x += p.vx + (p.kind === 'bubble' ? Math.sin(p.life * 0.06) * 0.3 : 0); p.y += p.vy; p.vx *= 0.99; p.rot += p.vr; p.life++;
      if (p.life > p.max || p.y > H + 20) tParts.splice(i, 1);
    }

    // back layer: peeking friends, then yarn strings
    bctx.clearRect(0, 0, W, H);
    const FR = clamp(W * 0.055, 30, 58);
    for (const f of tFriends) {
      f.vy += 0.4; f.jump += f.vy; if (f.jump > 0) { f.jump = 0; f.vy = 0; }
      drawFuzzy(bctx, f.fx * W, H + FR * 0.15 + Math.sin(t * 1.8 * ws + f.phase) * 6 + f.jump, FR, {
        hue: f.f.hue, eyes: f.f.eyes, mood: 'happy', look: [curX, curY], talk: cheering ? 0.9 : 0, happyEyes: cheering,
        blink: Math.sin(t * 0.9 + f.phase * 3) > 0.985 ? 1 : 0, tilt: Math.sin(t * 1.3 * ws + f.phase) * 0.08, seed: seed + f.phase * 10, t });
    }
    bctx.lineCap = 'round'; bctx.lineJoin = 'round';
    for (const s of tStrands) {
      const pts = s.pts.map(p => [p.x + p.jx, p.y + p.jy]);
      const drawLine = arr => { bctx.beginPath(); bctx.moveTo(arr[0][0], arr[0][1]); for (let i = 1; i < arr.length - 1; i++) bctx.quadraticCurveTo(arr[i][0], arr[i][1], (arr[i][0] + arr[i + 1][0]) / 2, (arr[i][1] + arr[i + 1][1]) / 2); bctx.lineTo(arr[arr.length - 1][0], arr[arr.length - 1][1]); bctx.stroke(); };
      bctx.strokeStyle = `hsl(${(s.hue + t * 40) % 360} 92% 60%)`; bctx.lineWidth = s.width; drawLine(pts);
      bctx.strokeStyle = 'rgba(255,255,255,0.4)'; bctx.lineWidth = s.width * 0.35; drawLine(pts.map(p => [p[0] - 0.6, p[1] - 0.6]));
      const f = ph * 1.4 - s.lag;
      if (f > 0 && f < 1) {
        const fi = f * TSEG, k = Math.floor(fi), fr = fi - k, a = pts[k], b = pts[Math.min(TSEG, k + 1)];
        bctx.fillStyle = '#fff'; starPath(bctx, lerp(a[0], b[0], fr), lerp(a[1], b[1], fr), 4.5, t * 4 + s.phase); bctx.fill();
      }
    }

    // front layer: sparkles, then the puppet
    fctx.clearRect(0, 0, W, H);
    for (const p of tParts) {
      const a = Math.min(1, (p.max - p.life) / 30); fctx.globalAlpha = a;
      const col = `hsl(${p.hue} 95% 64%)`;
      if (p.kind === 'star') { fctx.fillStyle = col; starPath(fctx, p.x, p.y, p.size, p.rot); fctx.fill(); }
      else if (p.kind === 'bubble') { fctx.strokeStyle = 'rgba(255,255,255,.85)'; fctx.lineWidth = 1.5; fctx.beginPath(); fctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); fctx.stroke(); fctx.fillStyle = col; fctx.globalAlpha = a * 0.25; fctx.fill(); }
      else { fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot); fctx.fillStyle = col; fctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6); fctx.restore(); }
    }
    fctx.globalAlpha = 1;
    fctx.fillStyle = 'rgba(40, 10, 80, 0.18)';
    fctx.beginPath(); fctx.ellipse(curX + 4, curY + R * 1.15, R * 0.9, R * 0.22, 0, 0, Math.PI * 2); fctx.fill();
    let blink = 0; const bp = t % 3.7; if (bp < 0.14) blink = bp < 0.07 ? bp / 0.07 : (0.14 - bp) / 0.07;
    const lk = charLook();
    drawFuzzy(fctx, curX, curY - bounce * 3, R * (lk.big || 1), {
      hue: lk.rainbow ? (t * 30) % 360 : lk.hue, rainbow: !!lk.rainbow, eyes: lk.eyes, mood: 'happy', look: [bcx, bcy], talk: TS.mouth, blink: cheering ? 0 : blink,
      happyEyes: cheering, tilt: TS.tilt, seed, t
    });
  }

  // ================= main loop =================
  let last = performance.now(), lastSeed = 0, seed = 1;
  function loop(now) {
    const dt = Math.min(50, now - last); last = now;
    const t = now / 1000;
    if (!P.calm && now - lastSeed > 90) { lastSeed = now; seed = (seed + 17.3) % 997; }
    try {
      if (titleOn) titleFrame(now, seed);
      drawZib(t, now, seed);
      if (screen === 'breathe') { B.update(dt); B.draw(t); } else zib.breath = lerp(zib.breath, 0, 0.1);
      if (screen === 'feel') F.draw(t, seed);
      if (screen === 'focus') { G.update(dt, now); G.draw(t); }
      if (screen === 'squeeze') { Q.update(dt); Q.draw(t, seed); }
      if (screen === 'kind') K.draw(t, seed);
      if (screen === 'switch') { SW.update(dt); SW.draw(t); }
    } catch (e) { console.error(e); }

    // confetti
    const { ctx, w, h } = fitCanvas(fxCv);
    ctx.clearRect(0, 0, w, h);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += 0.3; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life++;
      if (p.y > h + 20 || p.life > 180) { parts.splice(i, 1); continue; }
      ctx.fillStyle = `hsl(${p.hue} 90% 62%)`;
      if (p.star) { starPath(ctx, p.x, p.y, p.s, p.rot); ctx.fill(); }
      else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.s * 0.6, -p.s * 0.3, p.s * 1.2, p.s * 0.6); ctx.restore(); }
    }
    requestAnimationFrame(loop);
  }

  document.fonts?.ready?.then(() => { if (screen === 'hub') renderHub(); });
  renderHub();
  requestAnimationFrame(loop);
})();
