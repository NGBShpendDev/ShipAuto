// Service coordinates in metres. A renderer can map each district independently.
export const districts = ['Gumnshita', 'Prishtina', 'Gjlian'] as const
export type District = typeof districts[number]
export interface Point { district: District; x: number; z: number }
export interface Pose extends Point { yaw: number; speed?: number; air?: number; lift?: number; bank?: number; nose?: number }

export const places = {
  home:     { district: 'Gumnshita', x: 0, z: 0 },
  shop:     { district: 'Gumnshita', x: 24, z: -9.5 },
  oven:     { district: 'Gumnshita', x: -16, z: 6 },
  spring:   { district: 'Gumnshita', x: -10, z: 32 },
  school:   { district: 'Gumnshita', x: 18, z: 35 },
  junction: { district: 'Gumnshita', x: 0.8664, z: -117 },
  terminal: { district: 'Prishtina', x: 0, z: 35 },
  kurrizi:  { district: 'Prishtina', x: 0, z: 18 },
  studio:   { district: 'Prishtina', x: 8, z: -11 },
  station:  { district: 'Gjlian', x: -40.635, z: -193 },
  market:   { district: 'Gjlian', x: -19.6, z: -24 },
  hall:     { district: 'Gjlian', x: -58, z: 52 },
} as const satisfies Record<string, Point>
export type Place = keyof typeof places
export const gateways = {
  Gumnshita: 'junction', Prishtina: 'terminal', Gjlian: 'station',
} as const satisfies Record<District, Place>

export type Detour = 'oven' | 'spring'
export type Ending = 'voices' | 'village'
export interface Line { speaker: string; sq: string; en: string }
export interface Objective extends Line {
  id: string
  place: Place
  action: 'talk' | 'record' | 'load' | 'unload' | 'mix'
  prompt: string
}
export interface Mission {
  id: string
  title: string
  titleSq: string
  steps: Objective[]
}

function step(id: string, place: Place, action: Objective['action'], prompt: string,
              speaker: string, sq: string, en: string): Objective {
  return { id, place, action, prompt, speaker, sq, en }
}

// Roll once per household. Rejoining or loading a save never rerolls Fadil.
export function story(detour: Detour, ending?: Ending): Mission[] {
  const bread = detour === 'oven'
  return [
    {
      id: 'postcard', title: 'A postcard with no picture', titleSq: 'Kartolinë pa fotografi',
      steps: [
        step('call', 'home', 'talk', 'Answer Drita’s call in the family yard', 'Drita',
          'Çdo verë ma çoni të njëjtën foto të oborrit. A ma çoni sivjet pak zhurmë të shtëpisë?',
          'Every summer you send me the same picture of the yard. Could you send me the sound of home this year?'),
        step('borrow', 'shop', 'talk', 'Ask your cousin Fadil for his recorder at the arms shop', 'Fadil',
          'O kushëri, në dyqanin tem të armëve sot jap veç mikrofona. Magnetofonin e kam fshehë… prit pak.',
          'Cousin, today my arms shop only lends out microphones. I hid the tape recorder… give me a second.'),
        bread
          ? step('tin', 'oven', 'record', 'Open Fadil’s biscuit tin by the outdoor oven and record the baking lid (saç)', 'Hava',
            'Në kapak paska shkru “vida”. Hape! Qe, qet kërcitje të saçit e pret Drita.',
            'He wrote “screws” on the lid. Open it! That crackle from the baking lid is what Drita’s waiting for.')
          : step('jug', 'spring', 'record', 'Find the recorder in the empty milk churn and tape the spring', 'Hava',
            'Fadili e la në bidon të tamlit. Afroje te çezma, le ta dëgjojë Drita qysh mbushet shtamba.',
            'Fadil left it in the milk churn. Hold it by the tap so Drita can hear the jug filling up.'),
      ],
    },
    {
      id: 'side-b', title: 'Side B at Kurrizi', titleSq: 'Ana B te Kurrizi',
      steps: [
        step('ticket', 'junction', 'talk', 'Meet the minibus driver at the village junction', 'Luan',
          'Kaseta po sillet, po zani po zvarritet. Te Kurrizi në Prishtinë e ki Besën, ajo ta ndreq.',
          'The tape turns, but the sound drags. Go see Besa at Kurrizi in Prishtina. She can fix it.'),
        step('belt', 'kurrizi', 'talk', 'Take the recorder to Besa’s repair kiosk at Kurrizi', 'Besa',
          'Llastiku u zgjat. Sa ta ndërroj, ktheje kasetën në anën B. A e njeh atë za?',
          'The belt stretched. While I change it, flip the tape to side B. Recognize that voice?'),
        step('listen', 'studio', 'record', 'Copy the old recording at the neighbourhood radio studio', 'Drita, 1998',
          'A po punon kjo? Jam Drita prej Gumnshite. Sot kam me i pyet krejt çka u merr malli kur ikin.',
          'Is this thing on? I’m Drita from Gumnshita. Today I’ll ask everyone what they miss when they leave.'),
      ],
    },
    {
      id: 'anamorava', title: 'The travelling microphone', titleSq: 'Mikrofoni në udhëtim',
      steps: [
        step('dispatch', 'terminal', 'talk', 'Find Luan at the Prishtina bus terminal', 'Luan',
          'Drita na pat pyet edhe neve. Shko në treg të Gjlianit, te tezga me speca. Pyete për dajën Rrahman.',
          'Drita interviewed us too. Go to the pepper stall at the market in Gjlian. Ask for Uncle Rrahman.'),
        step('peppers', 'market', 'record', 'Record Rrahman’s answer at the pepper stall', 'Rrahman',
          'Krejt Anamorava shet speca, po veç motra jem i mat me sy e ta jep edhe njo për udhë. Ajo më mungon.',
          'All of Anamorava sells peppers, but only my sister weighs them by eye and slips you one for the road. I miss her.'),
        step('promise', 'hall', 'talk', 'Ask the hall caretaker for the old loudspeaker', 'Teuta',
          'Drita na la borxh një mbrëmje me këto incizime. Merreni altoparlantin e mbajeni në oborr të shkollës.',
          'Drita owes us an evening of these recordings. Take the speaker and put on the show in the schoolyard.'),
      ],
    },
    {
      id: 'freight', title: 'Four seats and a loudspeaker', titleSq: 'Katër ulëse e një altoparlant',
      steps: [
        step('collect', 'hall', 'load', 'Bring a vehicle to the hall and load the speaker as driver', 'Teuta',
          'Mos ma harroni kabllon! Herën e fundit Fadili e lidhi me të derën e oborrit.',
          'Don’t forget the cable! Last time Fadil used it to tie the yard gate shut.'),
        step('deliver', 'school', 'unload', 'Drive the loaded vehicle back to Gumnshita school', 'Fadil',
          'Kabllon e keni? Mirë. Se unë për çdo rast e solla derën.',
          'You have the cable? Good. I brought the gate just in case.'),
        step('crowd', 'school', 'record', 'Step out and record the neighbours taking their seats', 'Hava',
          'Mos iu thuaj me heshtë. Drita ka lypë zhurmë, e qet zhurmë e kemi tonën.',
          'Don’t tell them to be quiet. Drita asked for noise, and this noise is ours.'),
      ],
    },
    {
      id: 'premiere', title: 'Leave the line open', titleSq: 'Mos e mbyll telefonin',
      steps: [
        step('cut', 'shop', 'mix', 'Choose the opening sound at Fadil’s counter', 'Fadil',
          'A po ia nisim me zanin e Dritës a me katunin? Unë votova dy herë, tash e keni ju.',
          'Do we open with Drita’s voice or the village? I voted twice. Your turn.'),
        step('play', 'school', 'talk', 'Play the finished tape with Drita on the phone', 'Drita',
          ending === 'voices' ? 'Qysh paskam folë! Prit, a po më përgjigjet daja mbas gjithë këtyne vjetëve?'
            : bread ? 'Ai asht saçi i nanës. E di kur e çon kapakun, pa e pa hiç.'
              : 'Kjo asht çezma jonë! E di edhe kur ka me u derdhë uji prej shtambës.',
          ending === 'voices' ? 'Listen to me back then! Wait, is Uncle answering me after all these years?'
            : bread ? 'That’s Mum’s baking lid. I can tell when she lifts it without even looking.'
              : 'That’s our tap! I even know when the water will spill over the jug.'),
        step('reply', 'home', 'talk', 'Take the phone back to the family yard', 'Drita',
          'Mos e mbyllni. Qitne telefonin në dritare. Po du me nejt edhe pak me ju.',
          'Don’t hang up. Put the phone on the windowsill. I want to stay with you a little longer.'),
      ],
    },
  ]
}
