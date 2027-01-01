import {LISTING_LANGUAGES} from './listing-preference-options.mjs?v=1.1.494';

export function preferencesLanguage(languages = navigator.languages || [navigator.language]) {
  return languages.map(value => String(value).toLowerCase().split('-')[0])
    .find(value => LISTING_LANGUAGES.includes(value)) || 'en';
}

export const preferencesCopy = {
 en: {
  clearAll:'Clear all', closeList:'Close List',
  clearOffer:'Clear offer', clearCategory:'Clear category', clearCondition:'Clear condition',
  otherItemsFiltered:'Other Items exist which are filtered out.', keepFilter:'Keep filter', showAll:'Show all', closeFilteredItems:'Close filter prompt',
  filters:'Filters', filterPreference:'Filter Preference', panelTitle:'Custom Filters', close:'Close preferences', firstTitle:'What would you like to see?',
  intro:'We’ll save your choices in this browser. You can change them anytime under Filter Preference.',
  titleSearch:'Search by title', search:'Search', onlyMine:'My items', signInMine:'Sign in to see only your items.',
  resultsInfo:'About these results', showAllResults:'Show all items', noFilterMatches:'No items match these filters.', clearTitle:'Clear the title search.', disableSaved:'To see all items switch off the filter', clearMine:'Untick Show only my items.', moreLocalities:'Tick All localities.', offer:'Offer', category:'Category', condition:'Condition', sort:'Sort by',
  any:'Any', offerAll:'Show all', offerFree:'Show free only', newest:'Newest first', oldest:'Oldest first', nearest:'Nearest first',
  lowest:'Lowest price first', highest:'Highest price first', save:'Save and apply', skip:'Browse all',
  cancel:'Cancel', reset:'Reset to defaults', useSavedFilters:'Saved Filter Active', sortShort:'Sort', no:'No', yes:'Yes',
  clearSellerQuestion:'You’re viewing one seller. Clear seller view?', clearSeller:'Clear seller', keepViewingSeller:'Keep viewing',
  count:(matches,total)=>`Showing ${matches} of ${total} items`,
  countAll:total=>total===1?'Showing 1 item':total===0?'Showing 0 items':`Showing all ${total} items`,
  empty:'No items available yet', loading:'Loading items…',
  error:'Couldn’t load the listings.', retry:'Try again', newestFallback:'Location unavailable. Showing newest first.',
  storage:'Preferences will only last for this visit.', chooseCategory:'Choose a category',
  chooseCondition:'Choose the condition', requireCondition:'Choose the item’s condition',
  itemDetails:'Item details', detailsStep:'Details', description:'Description', itemTitle:'Item Title', basicsStep:'Basics', complete:'Complete', saveChanges:'Save changes', saving:'Saving…',
  missingFields:fields=>`To continue, complete ${fields.toLowerCase()}.`, withdrawn:'Your item has been withdrawn.', taken:paid=>paid?'Marked as sold. Thank you for passing it on.':'Marked as taken. Thank you for passing it on.',
  near:'Showing approximate distances between locality centres.'
 },
 mt: {
  clearAll:'Neħħi kollox', closeList:'Agħlaq il-lista',
  clearOffer:'Neħħi l-filtru tal-offerta', clearCategory:'Neħħi l-filtru tal-kategorija', clearCondition:'Neħħi l-filtru tal-kundizzjoni',
  otherItemsFiltered:'Hemm oġġetti oħra barra mill-filtri.', keepFilter:'Żomm il-filtru', showAll:'Uri kollox', closeFilteredItems:'Agħlaq il-messaġġ dwar il-filtru',
  filters:'Filtri', filterPreference:'Preferenza tal-filtri', panelTitle:'Filtri personalizzati', close:'Agħlaq il-preferenzi', firstTitle:'X’tixtieq tara?',
  intro:'L-għażliet jinżammu f’dan il-brawżer. Tista’ tibdilhom fi kwalunkwe ħin fil-Preferenza tal-filtri.',
  titleSearch:'Fittex skont it-titlu', search:'Fittex', onlyMine:'L-oġġetti tiegħi', signInMine:'Idħol biex tara l-oġġetti tiegħek biss.',
  resultsInfo:'Dwar dawn ir-riżultati', showAllResults:'Uri l-oġġetti kollha', noFilterMatches:'L-ebda oġġett ma jaqbel ma’ dawn il-filtri.', clearTitle:'Ħassar it-tfittxija fit-titlu.', disableSaved:'Biex tara l-oġġetti kollha, itfi l-filtru', clearMine:'Neħħi l-marka minn Uri l-oġġetti tiegħi biss.', moreLocalities:'Immarka l-lokalitajiet kollha.', offer:'Offerta', category:'Kategorija', condition:'Kundizzjoni', sort:'Ordna skont',
  any:'Kwalunkwe', offerAll:'Uri kollox', offerFree:'Uri biss dawk b’xejn', newest:'L-aktar ġodda l-ewwel', oldest:'L-eqdem l-ewwel', nearest:'L-eqreb l-ewwel',
  lowest:'L-irħas l-ewwel', highest:'L-ogħla prezz l-ewwel', save:'Issejvja u applika', skip:'Ara kollox',
  cancel:'Ikkanċella', reset:'Erġa’ lura għas-settings inizjali', useSavedFilters:'Filtru ssejvjat attiv', sortShort:'Ordna', no:'Le', yes:'Iva',
  clearSellerQuestion:'Qed tara l-oġġetti ta’ bejjiegħ wieħed. Trid tneħħi l-filtru tal-bejjiegħ?', clearSeller:'Neħħi l-filtru', keepViewingSeller:'Kompli ara',
  count:(matches,total)=>`Qed jintwerew ${matches} minn ${total} oġġett`,
  countAll:total=>total===1?'Qed jintwera oġġett wieħed':total===0?'Qed jintwerew 0 oġġetti':`Qed jintwerew l-oġġetti kollha (${total})`,
  empty:'Għad m’hemmx oġġetti disponibbli', loading:'Qed jittellgħu l-oġġetti…',
  error:'Ma stajniex intellgħu l-oġġetti.', retry:'Erġa’ pprova', newestFallback:'Il-lokalità mhix disponibbli. L-aktar ġodda qed jintwerew l-ewwel.',
  storage:'Il-preferenzi jdumu għal din iż-żjara biss.', chooseCategory:'Agħżel kategorija',
  chooseCondition:'Agħżel il-kundizzjoni', requireCondition:'Agħżel il-kundizzjoni tal-oġġett',
  itemDetails:'Dettalji tal-oġġett', detailsStep:'Dettalji', description:'Deskrizzjoni', itemTitle:'Titlu tal-oġġett', basicsStep:'Bażiku', complete:'Lest', saveChanges:'Issejvja l-bidliet', saving:'Qed jissejvja…',
  missingFields:fields=>`Biex tkompli, imla ${fields.toLowerCase()}.`, withdrawn:'L-oġġett tiegħek tneħħa.', taken:paid=>paid?'L-oġġett ġie mmarkat bħala mibjugħ.':'L-oġġett ġie mmarkat bħala meħud.',
  near:'Id-distanzi huma approssimattivi bejn iċ-ċentri tal-lokalitajiet.'
 },
 it: {
  clearAll:'Cancella tutto', closeList:'Chiudi elenco',
  clearOffer:'Rimuovi il filtro offerta', clearCategory:'Rimuovi il filtro categoria', clearCondition:'Rimuovi il filtro condizioni',
  otherItemsFiltered:'Altri oggetti sono esclusi dai filtri.', keepFilter:'Mantieni filtro', showAll:'Mostra tutto', closeFilteredItems:'Chiudi il messaggio sui filtri',
  filters:'Filtri', filterPreference:'Preferenza filtri', panelTitle:'Filtri personalizzati', close:'Chiudi preferenze', firstTitle:'Cosa vorresti vedere?',
  intro:'Le tue scelte vengono salvate in questo browser. Puoi modificarle in qualsiasi momento in Preferenza filtri.',
  titleSearch:'Cerca per titolo', search:'Cerca', onlyMine:'I miei oggetti', signInMine:'Accedi per vedere solo i tuoi oggetti.',
  resultsInfo:'Informazioni sui risultati', showAllResults:'Mostra tutti gli oggetti', noFilterMatches:'Nessun oggetto corrisponde a questi filtri.', clearTitle:'Cancella la ricerca per titolo.', disableSaved:'Per vedere tutti gli oggetti, disattiva il filtro', clearMine:'Deseleziona Mostra solo i miei oggetti.', moreLocalities:'Seleziona Tutte le località.', offer:'Offerta', category:'Categoria', condition:'Condizioni', sort:'Ordina per',
  any:'Qualsiasi', offerAll:'Mostra tutto', offerFree:'Mostra solo i gratuiti', newest:'Più recenti prima', oldest:'Meno recenti prima', nearest:'Più vicini prima',
  lowest:'Prezzo più basso prima', highest:'Prezzo più alto prima', save:'Salva e applica', skip:'Sfoglia tutto',
  cancel:'Annulla', reset:'Ripristina impostazioni predefinite', useSavedFilters:'Filtro salvato attivo', sortShort:'Ordina', no:'No', yes:'Sì',
  clearSellerQuestion:'Stai vedendo gli oggetti di un solo venditore. Vuoi rimuovere il filtro?', clearSeller:'Rimuovi il filtro', keepViewingSeller:'Continua a vedere',
  count:(matches,total)=>`Visualizzati ${matches} di ${total} oggetti`,
  countAll:total=>total===1?'Visualizzato 1 oggetto':total===0?'Visualizzati 0 oggetti':`Visualizzati tutti gli oggetti (${total})`,
  empty:'Non ci sono ancora oggetti disponibili', loading:'Caricamento degli oggetti…',
  error:'Impossibile caricare gli annunci.', retry:'Riprova', newestFallback:'Località non disponibile. Vengono mostrati prima i più recenti.',
  storage:'Le preferenze saranno valide solo per questa visita.', chooseCategory:'Scegli una categoria',
  chooseCondition:'Scegli le condizioni', requireCondition:'Indica le condizioni dell’oggetto',
  itemDetails:'Dettagli dell’oggetto', detailsStep:'Dettagli', description:'Descrizione', itemTitle:'Titolo dell’oggetto', basicsStep:'Dati di base', complete:'Completato', saveChanges:'Salva modifiche', saving:'Salvataggio…',
  missingFields:fields=>`Per continuare, completa ${fields.toLowerCase()}.`, withdrawn:'Il tuo annuncio è stato ritirato.', taken:paid=>paid?'L’oggetto risulta venduto.':'L’oggetto risulta ritirato.',
  near:'Le distanze tra i centri delle località sono approssimative.'
 }
};
