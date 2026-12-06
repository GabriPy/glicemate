/** Eventi sovrapponibili al grafico glicemico (insulina, carboidrati, note). */
export interface ChartEvent {
  id: string;
  type: 'insulin' | 'carbs' | 'note';
  at: string;
  label?: string;
  /** Per l'insulina: bolus, basal, correction, other. */
  kind?: string;
}
