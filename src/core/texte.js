export const TYPISCH = {
  wurfTuer: ['Gewalt ist keine Lösung. Bei dir ist allerdings auch Denken keine.', 'Die Tür hat zurückgeschaut. Sie ist enttäuscht.', 'Wurfkraft: vier. Zielgenauigkeit: drei. Erkenntnisgewinn: null.', 'Die Tür ist massiv. Du hingegen …'],
  wurf: ['Du räumst hinterher auf, ja?', 'Physik verstanden. Rest noch offen.', 'Ah, die berühmte Wurf-Methode.', 'Das war Eigentum des Hauses.', 'Schöner Bogen. Schlechter Plan.'],
  kombi: ['Diese beiden Dinge hassen sich.', 'Kombiniert ergibt das: Unsinn. Herzlichen Glückwunsch.', 'Ich notiere: Versucht, zwei Sachen aneinander zu halten.', 'Nein. Aber ich bewundere die Zuversicht.', 'Das ist kein Bastelkurs. Und wenn, wärst du durchgefallen.'],
  selbst: ['Du fuchtelst damit herum. Es passiert genau nichts.', 'So hält man das nicht. So hält das niemand.', 'Sehr überzeugend. Wovon auch immer.', 'Und? Fühlst du dich jetzt besser?'],
  zurueck: ['Du hast da etwas verloren. Ich habe es zurückgelegt. Bitte, gern.', 'Wichtige Gegenstände kommen hier von allein zurück. Extra für dich eingebaut.', 'Aufräumen kann ich also auch noch.'],
  springen: ['Springen? Das Budget reichte nur für Gehen.', 'Du kannst nicht springen. Du kannst ja kaum stehen.', 'Hüpfen löst keine Rätsel. Ich habe eine Studie dazu.'],
  voll: 'Deine Taschen sind voll. Dein Kopf hat ja noch Platz.',
  weit: 'Zu weit weg – geh näher ran',
};
export const RANG = n => n === 0 ? 'Verdächtig schlau' : n <= 3 ? 'Idiot ehrenhalber' : n <= 8 ? 'Staatlich geprüfter Idiot' : n <= 15 ? 'Idiot mit Auszeichnung' : 'Großmeister der Idiotie';
