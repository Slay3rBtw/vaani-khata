import { Item, itemsShort, Lang, rupees } from './logic';

export const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: 'en', label: 'English', speech: 'en-IN' },
  { id: 'hi', label: 'हिन्दी', speech: 'hi-IN' },
  { id: 'kn', label: 'ಕನ್ನಡ', speech: 'kn-IN' },
  { id: 'ml', label: 'മലയാളം', speech: 'ml-IN' },
  { id: 'ta', label: 'தமிழ்', speech: 'ta-IN' },
  { id: 'te', label: 'తెలుగు', speech: 'te-IN' },
];

type Dict = Record<string, string>;

// UI words. English is the fallback for anything missing.
const en: Dict = {
  shop_mode: 'Shop mode · hands-free', shop_mode_hint: 'Put the phone on the counter with this screen open. It listens and keeps only khata talk for you to check. Other talk is deleted.', shop_listening: 'Listening for khata…', shop_hearing: 'Hearing speech…', stop: 'Stop', heard_n: 'heard', found_n: 'entries found', trigger_word: 'Start word (optional)', trigger_hint: 'Only keep notes that start with this word, for example “khata”. Saves credits and avoids mistakes.', start_with: 'Start each note with',
  voice_note: 'Voice note', stores: 'Stores', store_open: 'Open now', add_store: 'Add a new store', add_store_hint: 'Each store has its own customers and khata.', delete_store_msg: 'All customers and entries of this store will be deleted from this phone. This can’t be undone.', danger_zone: 'Reset', reset_store: 'Reset this store', reset_store_hint: 'Delete all customers and entries. Settings and products stay.', reset_store_msg: 'This deletes {c} customers and {e} entries. Make a backup first if you may need them.', reset: 'Reset', reset_done: 'Store reset', demo_msg: 'This replaces the current customers and entries with demo data.', select: 'Select', remove_all: 'Remove all', remove_selected: 'Remove', save_selected: 'Save', confirm_remove: 'Remove {n} items?', confirm_remove_cust: 'These customers and all their entries will be deleted. You can tap Undo right after.', confirm_remove_msg: 'They will be deleted. You can tap Undo right after.', confirm_save: 'Save {n} entries?', confirm_save_msg: 'Each entry is saved as shown. Entries with no amount are skipped.', ask_phone_q: '{name}’s WhatsApp number? (for the receipt)', skip: 'Skip', talk_back: 'Talk it through', talk_back_hint: 'After a voice note the app reads it back, asks for anything missing and saves when you say “yes”.', ask_phone_set: 'Ask for the customer’s WhatsApp number', ask_phone_hint: 'Only when the number isn’t saved yet. Say “skip” to stop asking for that customer.', talk_listening: 'Listening for your answer…', talk_speaking: 'Speaking…', talk_thinking: 'Updating…', talk_start: 'Talk it through', say_yes: 'Say “yes” to save, or tell me what to change', wa_number: 'WhatsApp number', wa_receipt_to: 'Receipt can go to', new_number: 'new number', no_number: 'No number. Say “number 98450 12345” in the note to add one.', offline_reading: 'Read offline', typed: 'Typed', walk_in: 'Walk-in', add_entry: 'Add another customer', now_owes: 'now owes', change_details: 'Change details', save_auto: 'Save clear entries without asking', save_auto_hint: 'Entries the app is sure about are saved straight away. You can still undo.', speak_for: 'Speak for', heard: 'Heard', tap_play: 'Tap ▶ to hear the note again', advance_now: 'advance now', settled_now: 'all settled now',
  tab_home: 'Home', tab_customers: 'Customers', tab_reports: 'Reports', tab_settings: 'Settings',
  tap_to_speak: 'Tap and speak', listening: 'Listening… tap to finish', reading: 'Reading your note…',
  speak_hint: 'Say who, what, how much paid and how much is left. Example: “Raju anna took 3 crates of water, paid 200, 150 balance”.',
  type_instead: 'Type instead', to_collect: 'To collect', today: 'Today', sales: 'Sales', collected: 'Collected', credit_given: 'Credit given',
  check_save: 'Check and save', save: 'Save', saved: 'Saved', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', undo: 'Undo', done: 'Done', add: 'Add',
  customer: 'Customer', new_customer: 'New customer', items: 'Items', total: 'Bill total', paid: 'Paid now', balance: 'Balance',
  old_balance: 'Old balance', new_balance: 'New balance', gave_credit: 'Gave goods', got_payment: 'Got payment', cash_sale: 'Cash sale',
  waiting_notes: 'Voice notes waiting for internet', to_review: 'To check', recent: 'Recent entries', no_entries: 'No entries yet. Tap the mic and speak your first one.',
  search: 'Search name or phone', add_customer: 'Add customer', name: 'Name', phone: 'Phone (WhatsApp)', owes_you: 'owes you', you_owe: 'advance',
  settled: 'settled', send_reminder: 'Send reminder', share_statement: 'Share statement', receipt: 'Send receipt', call: 'Call', remind_me: 'Remind me',
  days: 'days', all: 'All', owing: 'Owing', oldest: 'Oldest due', biggest: 'Biggest due',
  shop: 'Shop', shop_name: 'Shop name', upi_id: 'UPI ID (for payment QR)', app_language: 'App language', message_language: 'WhatsApp message language',
  speech_language: 'Speech language', auto_detect: 'Detect automatically', speak_back: 'Read the entry back aloud', products: 'Products and prices',
  backup: 'Backup', export_csv: 'Export CSV', restore: 'Restore backup', demo: 'Load demo shop', api_key: 'Sarvam AI key',
  confidence_low: 'Please check this one', not_sure_customer: 'Who is this?', mismatch: 'The numbers don’t add up. Please check.',
  week: 'This week', month: 'This month', due_list: 'Who owes you', top_items: 'Top items', retry: 'Retry', play: 'Play', note: 'Note',
};

const hi: Dict = {
  shop_mode: 'दुकान मोड · बिना हाथ लगाए', shop_mode_hint: 'फ़ोन काउंटर पर रखें और यह स्क्रीन खुली रखें। यह सुनता है और सिर्फ़ खाते की बात जाँच के लिए रखता है। बाकी बातें मिटा दी जाती हैं।', shop_listening: 'खाते की बात सुन रहा है…', shop_hearing: 'आवाज़ सुन रहा है…', stop: 'रोकें', heard_n: 'सुने', found_n: 'एंट्री मिलीं', start_with: 'हर नोट इससे शुरू करें',
  voice_note: 'वॉइस नोट', now_owes: 'पर अब बाकी', change_details: 'बदलाव करें', save_auto: 'साफ़ एंट्री बिना पूछे सेव करें', save_auto_hint: 'जिन एंट्री पर ऐप को पक्का भरोसा है, वे सीधे सेव होंगी। फिर भी वापस ले सकते हैं।', speak_for: 'के लिए बोलें', heard: 'सुना', advance_now: 'अब एडवांस', settled_now: 'हिसाब साफ़',
  tab_home: 'होम', tab_customers: 'ग्राहक', tab_reports: 'रिपोर्ट', tab_settings: 'सेटिंग',
  tap_to_speak: 'दबाएँ और बोलें', listening: 'सुन रहा है… रुकने के लिए दबाएँ', reading: 'आपकी बात पढ़ रहा है…',
  speak_hint: 'बोलिए किसने क्या लिया, कितना दिया और कितना बाकी है। जैसे: “राजू भाई ने 3 क्रेट पानी लिया, 200 दिए, 150 बाकी”।',
  type_instead: 'लिखकर डालें', to_collect: 'लेना बाकी', today: 'आज', sales: 'बिक्री', collected: 'वसूली', credit_given: 'उधार दिया',
  check_save: 'जाँचें और सेव करें', save: 'सेव करें', saved: 'सेव हो गया', cancel: 'रद्द करें', delete: 'हटाएँ', edit: 'बदलें', undo: 'वापस लें', done: 'हो गया', add: 'जोड़ें',
  customer: 'ग्राहक', new_customer: 'नया ग्राहक', items: 'सामान', total: 'कुल बिल', paid: 'अभी दिए', balance: 'बाकी',
  old_balance: 'पुराना बाकी', new_balance: 'नया बाकी', gave_credit: 'सामान दिया', got_payment: 'पैसे मिले', cash_sale: 'नकद बिक्री',
  waiting_notes: 'इंटरनेट का इंतज़ार कर रहे नोट', to_review: 'जाँचना है', recent: 'हाल की एंट्री', no_entries: 'अभी कोई एंट्री नहीं। माइक दबाकर पहली एंट्री बोलें।',
  search: 'नाम या फ़ोन खोजें', add_customer: 'ग्राहक जोड़ें', name: 'नाम', phone: 'फ़ोन (WhatsApp)', owes_you: 'देना है', you_owe: 'एडवांस',
  settled: 'हिसाब साफ़', send_reminder: 'याद दिलाएँ', share_statement: 'खाता भेजें', receipt: 'रसीद भेजें', call: 'कॉल', remind_me: 'मुझे याद दिलाएँ',
  days: 'दिन', all: 'सभी', owing: 'बाकी वाले', oldest: 'सबसे पुराना', biggest: 'सबसे ज़्यादा',
  shop: 'दुकान', shop_name: 'दुकान का नाम', upi_id: 'UPI ID (QR के लिए)', app_language: 'ऐप की भाषा', message_language: 'WhatsApp संदेश की भाषा',
  speech_language: 'बोलने की भाषा', auto_detect: 'अपने आप पहचानें', speak_back: 'एंट्री बोलकर सुनाएँ', products: 'सामान और दाम',
  backup: 'बैकअप', export_csv: 'CSV निकालें', restore: 'बैकअप वापस लाएँ', demo: 'डेमो दुकान देखें', api_key: 'Sarvam AI key',
  confidence_low: 'कृपया इसे जाँचें', not_sure_customer: 'यह कौन है?', mismatch: 'हिसाब नहीं मिल रहा। कृपया जाँचें।',
  week: 'इस हफ़्ते', month: 'इस महीने', due_list: 'किस पर कितना बाकी', top_items: 'सबसे ज़्यादा बिका', retry: 'फिर कोशिश', play: 'सुनें', note: 'नोट',
};

const kn: Dict = {
  shop_mode: 'ಅಂಗಡಿ ಮೋಡ್ · ಕೈ ಬೇಡ', shop_mode_hint: 'ಫೋನ್ ಅನ್ನು ಕೌಂಟರ್ ಮೇಲೆ ಇಟ್ಟು ಈ ಪರದೆ ತೆರೆದಿಡಿ. ಇದು ಕೇಳಿ ಖಾತೆ ಮಾತನ್ನು ಮಾತ್ರ ಪರಿಶೀಲನೆಗೆ ಇಡುತ್ತದೆ. ಬೇರೆ ಮಾತು ಅಳಿಸಲಾಗುತ್ತದೆ.', shop_listening: 'ಖಾತೆ ಮಾತು ಕೇಳುತ್ತಿದೆ…', shop_hearing: 'ಮಾತು ಕೇಳುತ್ತಿದೆ…', stop: 'ನಿಲ್ಲಿಸಿ', heard_n: 'ಕೇಳಿದ್ದು', found_n: 'ಎಂಟ್ರಿ ಸಿಕ್ಕಿದೆ', start_with: 'ಪ್ರತಿ ನೋಟ್ ಇದರಿಂದ ಶುರು ಮಾಡಿ',
  voice_note: 'ವಾಯ್ಸ್ ನೋಟ್', now_owes: 'ಈಗ ಬಾಕಿ', change_details: 'ಬದಲಿಸಿ', save_auto: 'ಖಚಿತ ಎಂಟ್ರಿಗಳನ್ನು ಕೇಳದೆ ಉಳಿಸು', save_auto_hint: 'ಆ್ಯಪ್‌ಗೆ ಖಚಿತವಿರುವ ಎಂಟ್ರಿಗಳು ನೇರವಾಗಿ ಉಳಿಯುತ್ತವೆ. ಹಿಂದಕ್ಕೆ ತೆಗೆಯಬಹುದು.', speak_for: 'ಗಾಗಿ ಮಾತನಾಡಿ', heard: 'ಕೇಳಿದ್ದು', advance_now: 'ಈಗ ಮುಂಗಡ', settled_now: 'ಚುಕ್ತಾ ಆಯಿತು',
  tab_home: 'ಮುಖಪುಟ', tab_customers: 'ಗ್ರಾಹಕರು', tab_reports: 'ವರದಿ', tab_settings: 'ಸೆಟ್ಟಿಂಗ್',
  tap_to_speak: 'ಒತ್ತಿ ಮಾತನಾಡಿ', listening: 'ಕೇಳುತ್ತಿದೆ… ಮುಗಿಸಲು ಒತ್ತಿ', reading: 'ನಿಮ್ಮ ಮಾತು ಓದುತ್ತಿದೆ…',
  speak_hint: 'ಯಾರು, ಏನು, ಎಷ್ಟು ಕೊಟ್ಟರು, ಎಷ್ಟು ಬಾಕಿ ಎಂದು ಹೇಳಿ. ಉದಾ: “ರಾಜು ಅಣ್ಣ 3 ಕ್ರೇಟ್ ನೀರು ತಗೊಂಡ್ರು, 200 ಕೊಟ್ರು, 150 ಬಾಕಿ”.',
  type_instead: 'ಟೈಪ್ ಮಾಡಿ', to_collect: 'ಬರಬೇಕಾದದ್ದು', today: 'ಇಂದು', sales: 'ಮಾರಾಟ', collected: 'ಬಂದ ಹಣ', credit_given: 'ಕೊಟ್ಟ ಸಾಲ',
  check_save: 'ಪರಿಶೀಲಿಸಿ ಉಳಿಸಿ', save: 'ಉಳಿಸಿ', saved: 'ಉಳಿಸಲಾಗಿದೆ', cancel: 'ರದ್ದು', delete: 'ಅಳಿಸಿ', edit: 'ಬದಲಿಸಿ', undo: 'ಹಿಂದಕ್ಕೆ', done: 'ಆಯಿತು', add: 'ಸೇರಿಸಿ',
  customer: 'ಗ್ರಾಹಕ', new_customer: 'ಹೊಸ ಗ್ರಾಹಕ', items: 'ಸಾಮಾನು', total: 'ಒಟ್ಟು ಬಿಲ್', paid: 'ಈಗ ಕೊಟ್ಟದ್ದು', balance: 'ಬಾಕಿ',
  old_balance: 'ಹಳೆ ಬಾಕಿ', new_balance: 'ಹೊಸ ಬಾಕಿ', gave_credit: 'ಸಾಮಾನು ಕೊಟ್ಟೆ', got_payment: 'ಹಣ ಬಂತು', cash_sale: 'ನಗದು ಮಾರಾಟ',
  waiting_notes: 'ಇಂಟರ್ನೆಟ್‌ಗಾಗಿ ಕಾಯುತ್ತಿರುವ ನೋಟ್‌ಗಳು', to_review: 'ಪರಿಶೀಲಿಸಬೇಕು', recent: 'ಇತ್ತೀಚಿನ ಎಂಟ್ರಿ', no_entries: 'ಇನ್ನೂ ಎಂಟ್ರಿ ಇಲ್ಲ. ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ.',
  search: 'ಹೆಸರು ಅಥವಾ ಫೋನ್ ಹುಡುಕಿ', add_customer: 'ಗ್ರಾಹಕರನ್ನು ಸೇರಿಸಿ', name: 'ಹೆಸರು', phone: 'ಫೋನ್ (WhatsApp)', owes_you: 'ಕೊಡಬೇಕು', you_owe: 'ಮುಂಗಡ',
  settled: 'ಚುಕ್ತಾ', send_reminder: 'ನೆನಪಿಸಿ', share_statement: 'ಖಾತೆ ಕಳುಹಿಸಿ', receipt: 'ರಸೀದಿ ಕಳುಹಿಸಿ', call: 'ಕರೆ', remind_me: 'ನನಗೆ ನೆನಪಿಸಿ',
  days: 'ದಿನ', all: 'ಎಲ್ಲಾ', owing: 'ಬಾಕಿ ಇರುವವರು', oldest: 'ಹಳೆಯ ಬಾಕಿ', biggest: 'ದೊಡ್ಡ ಬಾಕಿ',
  shop: 'ಅಂಗಡಿ', shop_name: 'ಅಂಗಡಿ ಹೆಸರು', upi_id: 'UPI ID (QRಗಾಗಿ)', app_language: 'ಆ್ಯಪ್ ಭಾಷೆ', message_language: 'WhatsApp ಸಂದೇಶದ ಭಾಷೆ',
  speech_language: 'ಮಾತಿನ ಭಾಷೆ', auto_detect: 'ತಾನಾಗಿ ಗುರುತಿಸು', speak_back: 'ಎಂಟ್ರಿಯನ್ನು ಓದಿ ಹೇಳು', products: 'ಸಾಮಾನು ಮತ್ತು ಬೆಲೆ',
  backup: 'ಬ್ಯಾಕಪ್', export_csv: 'CSV ತೆಗೆಯಿರಿ', restore: 'ಬ್ಯಾಕಪ್ ಮರಳಿ ತನ್ನಿ', demo: 'ಡೆಮೊ ಅಂಗಡಿ', api_key: 'Sarvam AI key',
  confidence_low: 'ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ', not_sure_customer: 'ಇವರು ಯಾರು?', mismatch: 'ಲೆಕ್ಕ ಸರಿ ಹೊಂದುತ್ತಿಲ್ಲ. ಪರಿಶೀಲಿಸಿ.',
  week: 'ಈ ವಾರ', month: 'ಈ ತಿಂಗಳು', due_list: 'ಯಾರು ಎಷ್ಟು ಕೊಡಬೇಕು', top_items: 'ಹೆಚ್ಚು ಮಾರಾಟ', retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', play: 'ಕೇಳಿ', note: 'ಟಿಪ್ಪಣಿ',
};

const ml: Dict = {
  shop_mode: 'കട മോഡ് · കൈ വേണ്ട', shop_mode_hint: 'ഫോൺ കൗണ്ടറിൽ വെച്ച് ഈ സ്ക്രീൻ തുറന്നിടൂ. ഇത് കേട്ട് കണക്കിന്റെ സംസാരം മാത്രം പരിശോധനയ്ക്കായി സൂക്ഷിക്കും. മറ്റുള്ളവ മായ്ക്കും.', shop_listening: 'കണക്ക് കേൾക്കുന്നു…', shop_hearing: 'സംസാരം കേൾക്കുന്നു…', stop: 'നിർത്തൂ', heard_n: 'കേട്ടത്', found_n: 'എൻട്രികൾ കിട്ടി', start_with: 'ഓരോ കുറിപ്പും ഇതിൽ തുടങ്ങൂ',
  voice_note: 'വോയ്സ് നോട്ട്', now_owes: 'ഇപ്പോൾ ബാക്കി', change_details: 'മാറ്റം വരുത്തൂ', save_auto: 'ഉറപ്പുള്ള എൻട്രികൾ ചോദിക്കാതെ സേവ് ചെയ്യൂ', save_auto_hint: 'ആപ്പിന് ഉറപ്പുള്ളവ നേരിട്ട് സേവ് ആകും. തിരികെ എടുക്കാം.', speak_for: 'നായി പറയൂ', heard: 'കേട്ടത്', advance_now: 'ഇപ്പോൾ അഡ്വാൻസ്', settled_now: 'കണക്ക് തീർന്നു',
  tab_home: 'ഹോം', tab_customers: 'ഇടപാടുകാർ', tab_reports: 'റിപ്പോർട്ട്', tab_settings: 'സെറ്റിംഗ്സ്',
  tap_to_speak: 'അമർത്തി സംസാരിക്കൂ', listening: 'കേൾക്കുന്നു… നിർത്താൻ അമർത്തൂ', reading: 'നിങ്ങളുടെ കുറിപ്പ് വായിക്കുന്നു…',
  speak_hint: 'ആര്, എന്ത്, എത്ര തന്നു, എത്ര ബാക്കി എന്ന് പറയൂ. ഉദാ: “രാജു ചേട്ടൻ 3 ക്രേറ്റ് വെള്ളം വാങ്ങി, 200 തന്നു, 150 ബാക്കി”.',
  type_instead: 'ടൈപ്പ് ചെയ്യൂ', to_collect: 'കിട്ടാനുള്ളത്', today: 'ഇന്ന്', sales: 'വിൽപ്പന', collected: 'കിട്ടിയത്', credit_given: 'കടം കൊടുത്തത്',
  check_save: 'പരിശോധിച്ച് സേവ് ചെയ്യൂ', save: 'സേവ്', saved: 'സേവ് ചെയ്തു', cancel: 'റദ്ദാക്കൂ', delete: 'മായ്ക്കൂ', edit: 'മാറ്റൂ', undo: 'തിരികെ', done: 'കഴിഞ്ഞു', add: 'ചേർക്കൂ',
  customer: 'ഇടപാടുകാരൻ', new_customer: 'പുതിയ ഇടപാടുകാരൻ', items: 'സാധനങ്ങൾ', total: 'ആകെ ബിൽ', paid: 'ഇപ്പോൾ തന്നത്', balance: 'ബാക്കി',
  old_balance: 'പഴയ ബാക്കി', new_balance: 'പുതിയ ബാക്കി', gave_credit: 'സാധനം കൊടുത്തു', got_payment: 'പണം കിട്ടി', cash_sale: 'കാഷ് വിൽപ്പന',
  waiting_notes: 'ഇന്റർനെറ്റിനായി കാത്തിരിക്കുന്ന കുറിപ്പുകൾ', to_review: 'പരിശോധിക്കാൻ', recent: 'അടുത്തിടെ', no_entries: 'ഇതുവരെ ഒന്നുമില്ല. മൈക്ക് അമർത്തി പറയൂ.',
  search: 'പേര് അല്ലെങ്കിൽ ഫോൺ', add_customer: 'ഇടപാടുകാരനെ ചേർക്കൂ', name: 'പേര്', phone: 'ഫോൺ (WhatsApp)', owes_you: 'തരാനുണ്ട്', you_owe: 'അഡ്വാൻസ്',
  settled: 'തീർന്നു', send_reminder: 'ഓർമ്മിപ്പിക്കൂ', share_statement: 'കണക്ക് അയക്കൂ', receipt: 'രസീത് അയക്കൂ', call: 'വിളിക്കൂ', remind_me: 'എന്നെ ഓർമ്മിപ്പിക്കൂ',
  days: 'ദിവസം', all: 'എല്ലാം', owing: 'ബാക്കിയുള്ളവർ', oldest: 'പഴയ ബാക്കി', biggest: 'വലിയ ബാക്കി',
  shop: 'കട', shop_name: 'കടയുടെ പേര്', upi_id: 'UPI ID (QR-ന്)', app_language: 'ആപ്പ് ഭാഷ', message_language: 'WhatsApp സന്ദേശ ഭാഷ',
  speech_language: 'സംസാര ഭാഷ', auto_detect: 'സ്വയം കണ്ടെത്തൂ', speak_back: 'എൻട്രി ഉറക്കെ വായിക്കൂ', products: 'സാധനങ്ങളും വിലയും',
  backup: 'ബാക്കപ്പ്', export_csv: 'CSV എടുക്കൂ', restore: 'ബാക്കപ്പ് തിരികെ', demo: 'ഡെമോ കട', api_key: 'Sarvam AI key',
  confidence_low: 'ദയവായി പരിശോധിക്കൂ', not_sure_customer: 'ഇത് ആരാണ്?', mismatch: 'കണക്ക് ശരിയാകുന്നില്ല. പരിശോധിക്കൂ.',
  week: 'ഈ ആഴ്ച', month: 'ഈ മാസം', due_list: 'ആര് എത്ര തരാനുണ്ട്', top_items: 'കൂടുതൽ വിറ്റത്', retry: 'വീണ്ടും', play: 'കേൾക്കൂ', note: 'കുറിപ്പ്',
};

const ta: Dict = {
  shop_mode: 'கடை முறை · கை தேவையில்லை', shop_mode_hint: 'போனை கவுண்டரில் வைத்து இந்தத் திரையைத் திறந்து வையுங்கள். இது கேட்டு கணக்குப் பேச்சை மட்டும் சரிபார்க்க வைக்கும். மற்றவை நீக்கப்படும்.', shop_listening: 'கணக்குப் பேச்சைக் கேட்கிறது…', shop_hearing: 'பேச்சு கேட்கிறது…', stop: 'நிறுத்து', heard_n: 'கேட்டவை', found_n: 'பதிவுகள் கிடைத்தன', start_with: 'ஒவ்வொரு குறிப்பையும் இதில் தொடங்குங்கள்',
  voice_note: 'குரல் குறிப்பு', now_owes: 'இப்போது பாக்கி', change_details: 'மாற்று', save_auto: 'உறுதியான பதிவுகளைக் கேட்காமல் சேமி', save_auto_hint: 'செயலிக்கு உறுதியானவை நேரடியாகச் சேமிக்கப்படும். திரும்பப் பெறலாம்.', speak_for: 'க்காகப் பேசு', heard: 'கேட்டது', advance_now: 'இப்போது முன்பணம்', settled_now: 'கணக்கு தீர்ந்தது',
  tab_home: 'முகப்பு', tab_customers: 'வாடிக்கையாளர்', tab_reports: 'அறிக்கை', tab_settings: 'அமைப்பு',
  tap_to_speak: 'அழுத்திப் பேசுங்கள்', listening: 'கேட்கிறது… முடிக்க அழுத்துங்கள்', reading: 'உங்கள் குறிப்பைப் படிக்கிறது…',
  speak_hint: 'யார், என்ன, எவ்வளவு கொடுத்தார், எவ்வளவு பாக்கி என்று சொல்லுங்கள். எ.கா: “ராஜு அண்ணா 3 கிரேட் தண்ணீர் வாங்கினார், 200 கொடுத்தார், 150 பாக்கி”.',
  type_instead: 'தட்டச்சு செய்', to_collect: 'வர வேண்டியது', today: 'இன்று', sales: 'விற்பனை', collected: 'வசூல்', credit_given: 'கொடுத்த கடன்',
  check_save: 'சரிபார்த்து சேமி', save: 'சேமி', saved: 'சேமிக்கப்பட்டது', cancel: 'ரத்து', delete: 'நீக்கு', edit: 'மாற்று', undo: 'திரும்பப் பெறு', done: 'முடிந்தது', add: 'சேர்',
  customer: 'வாடிக்கையாளர்', new_customer: 'புதிய வாடிக்கையாளர்', items: 'பொருட்கள்', total: 'மொத்த பில்', paid: 'இப்போது கொடுத்தது', balance: 'பாக்கி',
  old_balance: 'பழைய பாக்கி', new_balance: 'புதிய பாக்கி', gave_credit: 'பொருள் கொடுத்தேன்', got_payment: 'பணம் வந்தது', cash_sale: 'ரொக்க விற்பனை',
  waiting_notes: 'இணையத்துக்காகக் காத்திருக்கும் குறிப்புகள்', to_review: 'சரிபார்க்க', recent: 'சமீபத்தியவை', no_entries: 'இன்னும் பதிவு இல்லை. மைக்கை அழுத்திப் பேசுங்கள்.',
  search: 'பெயர் அல்லது போன்', add_customer: 'வாடிக்கையாளரைச் சேர்', name: 'பெயர்', phone: 'போன் (WhatsApp)', owes_you: 'தர வேண்டும்', you_owe: 'முன்பணம்',
  settled: 'தீர்ந்தது', send_reminder: 'நினைவூட்டு', share_statement: 'கணக்கு அனுப்பு', receipt: 'ரசீது அனுப்பு', call: 'அழை', remind_me: 'எனக்கு நினைவூட்டு',
  days: 'நாள்', all: 'அனைத்தும்', owing: 'பாக்கி உள்ளவர்', oldest: 'பழைய பாக்கி', biggest: 'பெரிய பாக்கி',
  shop: 'கடை', shop_name: 'கடையின் பெயர்', upi_id: 'UPI ID (QR-க்கு)', app_language: 'செயலி மொழி', message_language: 'WhatsApp செய்தி மொழி',
  speech_language: 'பேச்சு மொழி', auto_detect: 'தானாகக் கண்டறி', speak_back: 'பதிவை உரக்கப் படி', products: 'பொருட்களும் விலையும்',
  backup: 'காப்பு', export_csv: 'CSV எடு', restore: 'காப்பை மீட்டெடு', demo: 'டெமோ கடை', api_key: 'Sarvam AI key',
  confidence_low: 'தயவுசெய்து சரிபார்க்கவும்', not_sure_customer: 'இவர் யார்?', mismatch: 'கணக்கு பொருந்தவில்லை. சரிபார்க்கவும்.',
  week: 'இந்த வாரம்', month: 'இந்த மாதம்', due_list: 'யார் எவ்வளவு தர வேண்டும்', top_items: 'அதிகம் விற்றவை', retry: 'மீண்டும்', play: 'கேள்', note: 'குறிப்பு',
};

const te: Dict = {
  shop_mode: 'దుకాణం మోడ్ · చేతులు అక్కర్లేదు', shop_mode_hint: 'ఫోన్‌ను కౌంటర్‌పై పెట్టి ఈ స్క్రీన్ తెరిచి ఉంచండి. ఇది విని ఖాతా మాటలను మాత్రమే చూడటానికి ఉంచుతుంది. మిగతావి తొలగిస్తుంది.', shop_listening: 'ఖాతా మాటలు వింటోంది…', shop_hearing: 'మాట వింటోంది…', stop: 'ఆపు', heard_n: 'విన్నవి', found_n: 'ఎంట్రీలు దొరికాయి', start_with: 'ప్రతి నోట్‌ను దీనితో మొదలుపెట్టండి',
  voice_note: 'వాయిస్ నోట్', now_owes: 'ఇప్పుడు బాకీ', change_details: 'మార్చు', save_auto: 'ఖచ్చితమైన ఎంట్రీలను అడగకుండా సేవ్ చేయి', save_auto_hint: 'యాప్‌కు ఖచ్చితంగా తెలిసినవి నేరుగా సేవ్ అవుతాయి. వెనక్కి తీసుకోవచ్చు.', speak_for: 'కోసం మాట్లాడండి', heard: 'విన్నది', advance_now: 'ఇప్పుడు అడ్వాన్స్', settled_now: 'బాకీ తీరింది',
  tab_home: 'హోమ్', tab_customers: 'కస్టమర్లు', tab_reports: 'రిపోర్ట్', tab_settings: 'సెట్టింగ్స్',
  tap_to_speak: 'నొక్కి మాట్లాడండి', listening: 'వింటోంది… ఆపడానికి నొక్కండి', reading: 'మీ మాట చదువుతోంది…',
  speak_hint: 'ఎవరు, ఏమి, ఎంత ఇచ్చారు, ఎంత బాకీ చెప్పండి. ఉదా: “రాజు అన్న 3 క్రేట్ల నీళ్ళు తీసుకున్నాడు, 200 ఇచ్చాడు, 150 బాకీ”.',
  type_instead: 'టైప్ చేయండి', to_collect: 'రావలసింది', today: 'ఈరోజు', sales: 'అమ్మకాలు', collected: 'వసూలు', credit_given: 'ఇచ్చిన అప్పు',
  check_save: 'చూసి సేవ్ చేయండి', save: 'సేవ్', saved: 'సేవ్ అయింది', cancel: 'రద్దు', delete: 'తొలగించు', edit: 'మార్చు', undo: 'వెనక్కి', done: 'అయింది', add: 'జోడించు',
  customer: 'కస్టమర్', new_customer: 'కొత్త కస్టమర్', items: 'సరుకులు', total: 'మొత్తం బిల్లు', paid: 'ఇప్పుడు ఇచ్చింది', balance: 'బాకీ',
  old_balance: 'పాత బాకీ', new_balance: 'కొత్త బాకీ', gave_credit: 'సరుకు ఇచ్చాను', got_payment: 'డబ్బు వచ్చింది', cash_sale: 'నగదు అమ్మకం',
  waiting_notes: 'ఇంటర్నెట్ కోసం ఎదురుచూస్తున్న నోట్స్', to_review: 'చూడాలి', recent: 'ఇటీవలివి', no_entries: 'ఇంకా ఎంట్రీలు లేవు. మైక్ నొక్కి మాట్లాడండి.',
  search: 'పేరు లేదా ఫోన్', add_customer: 'కస్టమర్‌ను జోడించు', name: 'పేరు', phone: 'ఫోన్ (WhatsApp)', owes_you: 'ఇవ్వాలి', you_owe: 'అడ్వాన్స్',
  settled: 'తీరింది', send_reminder: 'గుర్తు చేయి', share_statement: 'ఖాతా పంపు', receipt: 'రసీదు పంపు', call: 'కాల్', remind_me: 'నాకు గుర్తు చేయి',
  days: 'రోజులు', all: 'అన్నీ', owing: 'బాకీ ఉన్నవారు', oldest: 'పాత బాకీ', biggest: 'పెద్ద బాకీ',
  shop: 'దుకాణం', shop_name: 'దుకాణం పేరు', upi_id: 'UPI ID (QR కోసం)', app_language: 'యాప్ భాష', message_language: 'WhatsApp సందేశ భాష',
  speech_language: 'మాట్లాడే భాష', auto_detect: 'స్వయంగా గుర్తించు', speak_back: 'ఎంట్రీని చదివి వినిపించు', products: 'సరుకులు, ధరలు',
  backup: 'బ్యాకప్', export_csv: 'CSV తీయి', restore: 'బ్యాకప్ తిరిగి తెచ్చు', demo: 'డెమో దుకాణం', api_key: 'Sarvam AI key',
  confidence_low: 'దయచేసి చూడండి', not_sure_customer: 'వీరు ఎవరు?', mismatch: 'లెక్క సరిపోవడం లేదు. చూడండి.',
  week: 'ఈ వారం', month: 'ఈ నెల', due_list: 'ఎవరు ఎంత ఇవ్వాలి', top_items: 'ఎక్కువ అమ్మినవి', retry: 'మళ్ళీ', play: 'విను', note: 'గమనిక',
};

const DICTS: Record<Lang, Dict> = { en, hi, kn, ml, ta, te };

export function tr(lang: Lang, key: keyof typeof en | string): string {
  return DICTS[lang]?.[key] ?? en[key] ?? key;
}

// ---------------------------------------------------------------- WhatsApp message templates

interface MsgParts {
  shop: string;
  name: string;
  items?: string;
  total?: string;
  paid?: string;
  balance: string;
  date?: string;
  upi?: string;
}

type Tpl = { receipt: (p: MsgParts) => string; reminder: (p: MsgParts) => string; statementHead: (p: MsgParts) => string; thanks: string; upi: (u: string) => string };

export const MSG: Record<Lang, Tpl> = {
  en: {
    receipt: (p) => `🧾 *${p.shop}*\nHello ${p.name},\n${p.date}\n${p.items ? `Items: ${p.items}\n` : ''}${p.total ? `Bill: ${p.total}\n` : ''}${p.paid ? `Paid: ${p.paid}\n` : ''}*Balance due: ${p.balance}*`,
    reminder: (p) => `🙏 Namaste ${p.name},\nThis is a gentle reminder from *${p.shop}*. Your balance is *${p.balance}*. Please pay when you can.`,
    statementHead: (p) => `📒 *${p.shop}*\nAccount of ${p.name}\nBalance: *${p.balance}*`,
    thanks: 'Thank you!',
    upi: (u) => `Pay by UPI: ${u}`,
  },
  hi: {
    receipt: (p) => `🧾 *${p.shop}*\nनमस्ते ${p.name} जी,\n${p.date}\n${p.items ? `सामान: ${p.items}\n` : ''}${p.total ? `बिल: ${p.total}\n` : ''}${p.paid ? `जमा: ${p.paid}\n` : ''}*बाकी: ${p.balance}*`,
    reminder: (p) => `🙏 नमस्ते ${p.name} जी,\n*${p.shop}* की ओर से याद दिला रहे हैं। आपका बाकी *${p.balance}* है। सुविधा अनुसार भुगतान कर दें।`,
    statementHead: (p) => `📒 *${p.shop}*\n${p.name} जी का खाता\nबाकी: *${p.balance}*`,
    thanks: 'धन्यवाद!',
    upi: (u) => `UPI से भुगतान करें: ${u}`,
  },
  kn: {
    receipt: (p) => `🧾 *${p.shop}*\nನಮಸ್ಕಾರ ${p.name},\n${p.date}\n${p.items ? `ಸಾಮಾನು: ${p.items}\n` : ''}${p.total ? `ಬಿಲ್: ${p.total}\n` : ''}${p.paid ? `ಕೊಟ್ಟದ್ದು: ${p.paid}\n` : ''}*ಬಾಕಿ: ${p.balance}*`,
    reminder: (p) => `🙏 ನಮಸ್ಕಾರ ${p.name},\n*${p.shop}* ಇಂದ ಒಂದು ನೆನಪು. ನಿಮ್ಮ ಬಾಕಿ *${p.balance}*. ಅನುಕೂಲವಾದಾಗ ಪಾವತಿಸಿ.`,
    statementHead: (p) => `📒 *${p.shop}*\n${p.name} ಅವರ ಖಾತೆ\nಬಾಕಿ: *${p.balance}*`,
    thanks: 'ಧನ್ಯವಾದಗಳು!',
    upi: (u) => `UPI ಮೂಲಕ ಪಾವತಿಸಿ: ${u}`,
  },
  ml: {
    receipt: (p) => `🧾 *${p.shop}*\nനമസ്കാരം ${p.name},\n${p.date}\n${p.items ? `സാധനങ്ങൾ: ${p.items}\n` : ''}${p.total ? `ബിൽ: ${p.total}\n` : ''}${p.paid ? `തന്നത്: ${p.paid}\n` : ''}*ബാക്കി: ${p.balance}*`,
    reminder: (p) => `🙏 നമസ്കാരം ${p.name},\n*${p.shop}*-ൽ നിന്നുള്ള ഓർമ്മപ്പെടുത്തൽ. നിങ്ങളുടെ ബാക്കി *${p.balance}* ആണ്. സൗകര്യം പോലെ അടയ്ക്കുക.`,
    statementHead: (p) => `📒 *${p.shop}*\n${p.name}-ന്റെ കണക്ക്\nബാക്കി: *${p.balance}*`,
    thanks: 'നന്ദി!',
    upi: (u) => `UPI വഴി അടയ്ക്കാം: ${u}`,
  },
  ta: {
    receipt: (p) => `🧾 *${p.shop}*\nவணக்கம் ${p.name},\n${p.date}\n${p.items ? `பொருட்கள்: ${p.items}\n` : ''}${p.total ? `பில்: ${p.total}\n` : ''}${p.paid ? `கொடுத்தது: ${p.paid}\n` : ''}*பாக்கி: ${p.balance}*`,
    reminder: (p) => `🙏 வணக்கம் ${p.name},\n*${p.shop}* இலிருந்து ஒரு நினைவூட்டல். உங்கள் பாக்கி *${p.balance}*. வசதிப்படும்போது செலுத்தவும்.`,
    statementHead: (p) => `📒 *${p.shop}*\n${p.name} கணக்கு\nபாக்கி: *${p.balance}*`,
    thanks: 'நன்றி!',
    upi: (u) => `UPI மூலம் செலுத்தவும்: ${u}`,
  },
  te: {
    receipt: (p) => `🧾 *${p.shop}*\nనమస్కారం ${p.name},\n${p.date}\n${p.items ? `సరుకులు: ${p.items}\n` : ''}${p.total ? `బిల్లు: ${p.total}\n` : ''}${p.paid ? `ఇచ్చింది: ${p.paid}\n` : ''}*బాకీ: ${p.balance}*`,
    reminder: (p) => `🙏 నమస్కారం ${p.name},\n*${p.shop}* నుండి చిన్న గుర్తు. మీ బాకీ *${p.balance}*. వీలైనప్పుడు చెల్లించండి.`,
    statementHead: (p) => `📒 *${p.shop}*\n${p.name} ఖాతా\nబాకీ: *${p.balance}*`,
    thanks: 'ధన్యవాదాలు!',
    upi: (u) => `UPI ద్వారా చెల్లించండి: ${u}`,
  },
};

/** What the phone says back after saving, in the shop's language. */
export function spokenConfirm(lang: Lang, name: string, balance: string): string {
  switch (lang) {
    case 'hi': return `${name}, बाकी ${balance}`;
    case 'kn': return `${name}, ಬಾಕಿ ${balance}`;
    case 'ml': return `${name}, ബാക്കി ${balance}`;
    case 'ta': return `${name}, பாக்கி ${balance}`;
    case 'te': return `${name}, బాకీ ${balance}`;
    default: return `${name}, balance ${balance}`;
  }
}

/** A one-line, plain-language title for an entry, e.g. "Raju took 3 crate water · paid ₹200". */
export function entryTitle(lang: Lang, e: { name: string; kind: string; items: string; total: string; paid: string; hasPaid: boolean }): string {
  const what = e.items || e.total;
  const n = e.name;
  const P: Record<Lang, { took: () => string; paidAlso: () => string; payment: () => string; cash: () => string }> = {
    en: { took: () => `${n} took ${what}`, paidAlso: () => ` · paid ${e.paid}`, payment: () => `${n} paid ${e.paid}`, cash: () => `Cash sale · ${what}` },
    hi: { took: () => `${n} ने ${what} लिया`, paidAlso: () => ` · ${e.paid} दिए`, payment: () => `${n} ने ${e.paid} दिए`, cash: () => `नकद बिक्री · ${what}` },
    kn: { took: () => `${n} ${what} ತಗೊಂಡ್ರು`, paidAlso: () => ` · ${e.paid} ಕೊಟ್ರು`, payment: () => `${n} ${e.paid} ಕೊಟ್ರು`, cash: () => `ನಗದು ಮಾರಾಟ · ${what}` },
    ml: { took: () => `${n} ${what} വാങ്ങി`, paidAlso: () => ` · ${e.paid} തന്നു`, payment: () => `${n} ${e.paid} തന്നു`, cash: () => `കാഷ് വിൽപ്പന · ${what}` },
    ta: { took: () => `${n} ${what} வாங்கினார்`, paidAlso: () => ` · ${e.paid} கொடுத்தார்`, payment: () => `${n} ${e.paid} கொடுத்தார்`, cash: () => `ரொக்க விற்பனை · ${what}` },
    te: { took: () => `${n} ${what} తీసుకున్నారు`, paidAlso: () => ` · ${e.paid} ఇచ్చారు`, payment: () => `${n} ${e.paid} ఇచ్చారు`, cash: () => `నగదు అమ్మకం · ${what}` },
  };
  const L = P[lang] || P.en;
  if (e.kind === 'payment') return L.payment();
  if (e.kind === 'cash' || !n) return L.cash();
  // Just an amount on the tab ("Yohan owes me 20"): say it as udhaar.
  if (!e.items) return `${n} · ${e.total} ${({ en: 'on khata', hi: 'उधार', kn: 'ಬಾಕಿ', ml: 'കടം', ta: 'கடன்', te: 'బాకీ' } as Record<Lang, string>)[lang] || 'on khata'}` + (e.hasPaid ? L.paidAlso() : '');
  return L.took() + (e.hasPaid ? L.paidAlso() : '');
}

export function titleFor(lang: Lang, name: string, x: { kind: string; items: Item[]; total: number; paid: number }): string {
  return entryTitle(lang, { name, kind: x.kind, items: itemsShort(x.items), total: rupees(x.total), paid: rupees(x.paid), hasPaid: x.paid > 0 });
}

// ---------------------------------------------------------------- talk-back lines (spoken aloud)
type TalkKey = 'ask_customer' | 'ask_total' | 'ask_paid' | 'ask_phone' | 'ask_save' | 'ask_change' | 'not_understood' | 'saved' | 'ok_screen';
const TALK: Record<Lang, Record<TalkKey, (n: string) => string> & { rupees: string }> = {
  en: {
    ask_customer: () => 'Who is this for?', ask_total: (n) => `What is the total bill for ${n}?`, ask_paid: (n) => `How much did ${n} pay?`,
    ask_phone: (n) => `What is ${n}'s WhatsApp number? Say skip to leave it.`, ask_save: () => 'Shall I save?', ask_change: () => 'What should I change?',
    not_understood: () => "Sorry, I didn't get that.", saved: () => 'Saved.', ok_screen: () => 'Okay. You can change it on the screen.', rupees: 'rupees',
  },
  hi: {
    ask_customer: () => 'यह किसके खाते में है?', ask_total: (n) => `${n} का कुल बिल कितना है?`, ask_paid: (n) => `${n} ने कितने दिए?`,
    ask_phone: (n) => `${n} का व्हाट्सऐप नंबर क्या है? नहीं है तो छोड़ो बोलिए।`, ask_save: () => 'सेव करूँ?', ask_change: () => 'क्या बदलना है?',
    not_understood: () => 'माफ़ कीजिए, समझ नहीं आया।', saved: () => 'सेव हो गया।', ok_screen: () => 'ठीक है, स्क्रीन पर बदल लीजिए।', rupees: 'रुपये',
  },
  kn: {
    ask_customer: () => 'ಇದು ಯಾರ ಖಾತೆಗೆ?', ask_total: (n) => `${n} ಅವರ ಒಟ್ಟು ಬಿಲ್ ಎಷ್ಟು?`, ask_paid: (n) => `${n} ಎಷ್ಟು ಕೊಟ್ಟರು?`,
    ask_phone: (n) => `${n} ಅವರ ವಾಟ್ಸಾಪ್ ನಂಬರ್ ಏನು? ಬೇಡ ಅಂದ್ರೆ ಬಿಡಿ ಅನ್ನಿ.`, ask_save: () => 'ಸೇವ್ ಮಾಡ್ಲಾ?', ask_change: () => 'ಏನು ಬದಲಾಯಿಸಬೇಕು?',
    not_understood: () => 'ಕ್ಷಮಿಸಿ, ಅರ್ಥ ಆಗಲಿಲ್ಲ.', saved: () => 'ಸೇವ್ ಆಯ್ತು.', ok_screen: () => 'ಸರಿ, ಸ್ಕ್ರೀನ್ ಮೇಲೆ ಬದಲಾಯಿಸಿ.', rupees: 'ರೂಪಾಯಿ',
  },
  ml: {
    ask_customer: () => 'ഇത് ആരുടെ കണക്കിൽ?', ask_total: (n) => `${n}-ന്റെ ആകെ ബിൽ എത്ര?`, ask_paid: (n) => `${n} എത്ര തന്നു?`,
    ask_phone: (n) => `${n}-ന്റെ വാട്സ്ആപ്പ് നമ്പർ എന്താണ്? വേണ്ടെങ്കിൽ വേണ്ട എന്ന് പറയൂ.`, ask_save: () => 'സേവ് ചെയ്യട്ടെ?', ask_change: () => 'എന്താണ് മാറ്റേണ്ടത്?',
    not_understood: () => 'ക്ഷമിക്കണം, മനസ്സിലായില്ല.', saved: () => 'സേവ് ചെയ്തു.', ok_screen: () => 'ശരി, സ്ക്രീനിൽ മാറ്റാം.', rupees: 'രൂപ',
  },
  ta: {
    ask_customer: () => 'இது யார் கணக்கு?', ask_total: (n) => `${n} மொத்த பில் எவ்வளவு?`, ask_paid: (n) => `${n} எவ்வளவு கொடுத்தார்?`,
    ask_phone: (n) => `${n} வாட்ஸ்அப் நம்பர் என்ன? வேண்டாம் என்றால் வேண்டாம் சொல்லுங்கள்.`, ask_save: () => 'சேவ் பண்ணட்டுமா?', ask_change: () => 'என்ன மாற்றணும்?',
    not_understood: () => 'மன்னிக்கவும், புரியவில்லை.', saved: () => 'சேவ் ஆச்சு.', ok_screen: () => 'சரி, திரையில் மாற்றுங்கள்.', rupees: 'ரூபாய்',
  },
  te: {
    ask_customer: () => 'ఇది ఎవరి ఖాతా?', ask_total: (n) => `${n} మొత్తం బిల్లు ఎంత?`, ask_paid: (n) => `${n} ఎంత ఇచ్చారు?`,
    ask_phone: (n) => `${n} వాట్సాప్ నంబర్ ఏమిటి? వద్దంటే వద్దు అనండి.`, ask_save: () => 'సేవ్ చేయనా?', ask_change: () => 'ఏం మార్చాలి?',
    not_understood: () => 'క్షమించండి, అర్థం కాలేదు.', saved: () => 'సేవ్ అయింది.', ok_screen: () => 'సరే, స్క్రీన్ మీద మార్చండి.', rupees: 'రూపాయలు',
  },
};

export function talk(lang: Lang, key: TalkKey, name = ''): string {
  return (TALK[lang] || TALK.en)[key](name);
}

/** "₹1,200" -> "1200 rupees" so the phone's voice reads amounts naturally. */
export function sayAmounts(lang: Lang, s: string): string {
  const w = (TALK[lang] || TALK.en).rupees;
  return s.replace(/-?₹\s?([\d,]+(?:\.\d+)?)/g, (_, n) => `${n.replace(/,/g, '')} ${w}`).replace(/\s·\s/g, ', ');
}
