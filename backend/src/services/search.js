// Product search: Hindi (Devanagari), Hinglish, English, typos and partial typing.
// Catalog is small, so ranking is done in memory (no Atlas Search / Elasticsearch needed).

export const EXTRA_SYNONYMS = [

  // ==============================
  // EXOTIC & INTERNATIONAL FRUITS
  // ==============================
  ['dragon fruit', 'pitaya', 'pitahaya', 'ड्रैगन फ्रूट'],
  ['avocado', 'butter fruit', 'makhan phal', 'एवोकाडो', 'मक्खन फल'],
  ['blueberry', 'blueberries', 'ब्लूबेरी'],
  ['blackberry', 'blackberries', 'ब्लैकबेरी'],
  ['raspberry', 'raspberries', 'रास्पबेरी'],
  ['cranberry', 'cranberries', 'क्रैनबेरी'],
  ['mulberry', 'shahtoot', 'शहतूत'],
  ['fig', 'anjeer', 'अंजीर'],
  ['dates', 'date', 'khajoor', 'khajur', 'खजूर'],
  ['dried dates', 'chuara', 'chuhara', 'छुहारा'],
  ['passion fruit', 'krishna phal', 'पैशन फ्रूट'],
  ['star fruit', 'carambola', 'kamrakh', 'कमरख'],
  ['persimmon', 'japanese fruit', 'जापानी फल'],
  ['pomelo', 'chakotra', 'चकोतरा'],
  ['grapefruit', 'चकोतरा'],
  ['tangerine', 'mandarin', 'किन्नू', 'मंदारिन'],
  ['blood orange', 'red orange'],
  ['kiwano', 'horned melon'],
  ['rambutan', 'रामबूटान'],
  ['mangosteen', 'मैंगोस्टीन'],
  ['longan', 'लोंगन'],
  ['durian', 'ड्यूरियन'],
  ['breadfruit', 'विलायती कटहल'],
  ['soursop', 'graviola'],
  ['cranberry fruit', 'करौंदा', 'karonda'],
  ['phalsa', 'falsa', 'फालसा'],
  ['ber', 'jujube', 'बेर'],
  ['wood apple', 'kaitha', 'कठबेल'],
  ['bael', 'bel fruit', 'बेल'],
  ['tamarind', 'imli', 'इमली'],
  ['raw mango', 'kachcha aam', 'kairi', 'अमिया', 'कैरी'],
  ['green apple', 'हरी सेब'],
  ['red apple', 'लाल सेब'],
  ['black grapes', 'काले अंगूर'],
  ['green grapes', 'हरे अंगूर'],
  ['seedless grapes', 'बिना बीज के अंगूर'],
  ['red grapes', 'लाल अंगूर'],

  // ==============================
  // MORE INDIAN FRUITS
  // ==============================
  ['raw papaya', 'kachcha papita', 'कच्चा पपीता'],
  ['raw banana', 'kachcha kela', 'plantain', 'कच्चा केला'],
  ['elephant apple', 'ou tenga'],
  ['monkey jack', 'lakoocha'],
  ['indian jujube', 'desi ber'],
  ['indian gooseberry', 'nellikai', 'amla', 'आंवला'],
  ['kokum', 'kokam', 'कोकम'],
  ['ice apple', 'tadgola', 'nungu', 'ताड़गोला'],
  ['palm fruit', 'taal', 'ताड़ फल'],
  ['rose apple', 'water apple', 'जामरूल'],
  ['java apple', 'jamrul'],
  ['jamun', 'black plum', 'java plum', 'जामुन'],
  ['wild mango', 'jungle mango'],
  ['elephant fruit', 'कर्मल'],

  // ==============================
  // ROOT VEGETABLES
  // ==============================
  ['sweet potato', 'shakarkand', 'शकरकंद'],
  ['yam', 'ratalu', 'suran', 'जिमीकंद', 'सूरन'],
  ['elephant foot yam', 'suran', 'जिमीकंद'],
  ['colocasia', 'arbi', 'arvi', 'अरबी'],
  ['taro root', 'arbi', 'अरवी'],
  ['cassava', 'tapioca', 'sabudana root', 'कसावा'],
  ['turnip', 'shaljam', 'शलजम'],
  ['parsnip', 'पार्सनिप'],
  ['celeriac', 'celery root'],
  ['lotus root', 'kamal kakdi', 'भेड़', 'कमल ककड़ी'],
  ['raw turmeric', 'kacchi haldi', 'अदरक हल्दी', 'कच्ची हल्दी'],
  ['raw ginger', 'fresh ginger', 'ताजा अदरक'],
  ['spring onion root', 'हरा प्याज'],
  ['shallot', 'small onion', 'madras onion', 'छोटा प्याज'],
  ['red onion', 'लाल प्याज'],
  ['white onion', 'सफेद प्याज'],
  ['pearl onion', 'sambar onion'],
  ['leek', 'लीक'],
  ['celery', 'अजमोद', 'सेलेरी'],
  ['fennel bulb', 'saunf bulb'],
  ['jicama', 'yam bean'],

  // ==============================
  // MORE VEGETABLES
  // ==============================
  ['zucchini', 'courgette', 'जुकिनी'],
  ['yellow zucchini', 'yellow courgette'],
  ['red cabbage', 'purple cabbage', 'लाल पत्ता गोभी'],
  ['chinese cabbage', 'napa cabbage'],
  ['lettuce', 'सलाद पत्ता'],
  ['iceberg lettuce', 'आइसबर्ग लेट्यूस'],
  ['romaine lettuce', 'cos lettuce'],
  ['kale', 'केल'],
  ['swiss chard', 'chard'],
  ['asparagus', 'शतावरी'],
  ['artichoke', 'आर्टिचोक'],
  ['brussels sprouts', 'ब्रसेल्स स्प्राउट्स'],
  ['celery stalk', 'सेलेरी डंठल'],
  ['leek vegetable', 'लीक सब्जी'],
  ['fennel', 'saunf', 'सौंफ'],
  ['baby corn', 'छोटा मक्का'],
  ['sweet corn', 'मकई', 'स्वीट कॉर्न'],
  ['raw corn', 'भुट्टा'],
  ['cherry tomato', 'चेरी टमाटर'],
  ['yellow tomato', 'पीला टमाटर'],
  ['green tomato', 'हरा टमाटर'],
  ['red bell pepper', 'लाल शिमला मिर्च'],
  ['yellow bell pepper', 'पीली शिमला मिर्च'],
  ['green bell pepper', 'हरी शिमला मिर्च'],
  ['jalapeno', 'jalapeno pepper', 'जलापेनो'],
  ['habanero', 'हैबानेरो'],
  ['red chilli', 'lal mirch', 'लाल मिर्च'],
  ['green jalapeno', 'हरी जलापेनो'],
  ['thai chilli', 'bird eye chilli'],
  ['banana pepper', 'केला मिर्च'],
  ['raw jackfruit', 'kathal', 'कच्चा कटहल'],
  ['drumstick', 'sahjan', 'moringa pods', 'सहजन'],
  ['moringa leaves', 'सहजन पत्ता'],
  ['raw banana flower', 'banana blossom', 'केले का फूल'],
  ['banana stem', 'केले का तना'],
  ['ash gourd', 'winter melon', 'petha', 'पेठा'],
  ['snake gourd', 'chichinda', 'चिचिंडा'],
  ['pointed gourd', 'parwal', 'parval', 'परवल'],
  ['ivy gourd', 'tindora', 'kundru', 'कुंदरू', 'टिंडोरा'],
  ['apple gourd', 'tinda', 'टिंडा'],
  ['sponge gourd', 'gilki', 'ghiya tori', 'गिलकी'],
  ['teasel gourd', 'kakora', 'कंटोला'],
  ['round gourd', 'tinda'],
  ['cluster beans', 'guar', 'guwar', 'ग्वार फली'],
  ['broad beans', 'sem', 'sem phali', 'सेम'],
  ['hyacinth beans', 'avarekalu'],
  ['fava beans', 'broad bean'],
  ['snow peas', 'mangetout'],
  ['sugar snap peas', 'snap peas'],
  ['edamame', 'soybean pods'],
  ['raw papaya vegetable', 'green papaya'],

  // ==============================
  // LEAFY VEGETABLES & HERBS
  // ==============================
  ['amaranth leaves', 'chaulai', 'चौलाई'],
  ['red amaranth', 'lal chaulai', 'लाल चौलाई'],
  ['bathua', 'chenopodium', 'बथुआ'],
  ['chaulai saag', 'amaranth saag'],
  ['gongura', 'ambadi', 'sorrel leaves'],
  ['colocasia leaves', 'arbi patta', 'अरबी के पत्ते'],
  ['mustard greens', 'sarson ka saag', 'सरसों का साग'],
  ['fenugreek leaves', 'methi leaves', 'मेथी पत्ता'],
  ['dill leaves', 'suva', 'sowa', 'सोया साग'],
  ['spring onion', 'scallion', 'हरा प्याज'],
  ['chives', 'चीव्स'],
  ['basil', 'tulsi', 'तुलसी'],
  ['thai basil', 'थाई बेसिल'],
  ['parsley', 'पार्सले'],
  ['rosemary', 'रोजमेरी'],
  ['thyme', 'थाइम'],
  ['oregano', 'ओरेगैनो'],
  ['sage', 'सेज'],
  ['lemongrass', 'lemon grass', 'नींबू घास'],
  ['curry leaves', 'kadi patta', 'करी पत्ता'],
  ['betel leaves', 'paan leaves', 'पान के पत्ते'],
  ['water spinach', 'kangkong'],
  ['purslane', 'kulfa', 'कुलफा'],
  ['malabar spinach', 'poi saag', 'पोई साग'],
  ['red spinach', 'lal palak', 'लाल पालक'],
  ['fenugreek sprouts', 'methi sprouts'],

  // ==============================
  // MUSHROOMS
  // ==============================
  ['button mushroom', 'white mushroom'],
  ['oyster mushroom', 'ढिंगरी'],
  ['shiitake mushroom', 'shiitake'],
  ['portobello mushroom', 'portabella'],
  ['cremini mushroom', 'brown mushroom'],
  ['enoki mushroom', 'enokitake'],
  ['king oyster mushroom', 'king trumpet mushroom'],
  ['milky mushroom', 'दूधिया मशरूम'],
  ['wood ear mushroom', 'black fungus'],
  ['morel mushroom', 'gucchi', 'गुच्छी'],
  ['truffle mushroom', 'truffle'],
  ['dried mushroom', 'सूखे मशरूम'],

  // ==============================
  // DRY FRUITS
  // ==============================
  ['cashew', 'cashew nut', 'kaju', 'काजू'],
  ['almond', 'badam', 'बादाम'],
  ['walnut', 'akhrot', 'अखरोट'],
  ['pistachio', 'pista', 'पिस्ता'],
  ['raisins', 'kishmish', 'kismis', 'किशमिश'],
  ['black raisins', 'munakka', 'मुनक्का'],
  ['golden raisins', 'golden kishmish'],
  ['dried fig', 'anjeer', 'सूखा अंजीर'],
  ['dried apricot', 'khubani', 'सूखी खुबानी'],
  ['dried cranberry', 'सूखी क्रैनबेरी'],
  ['dried blueberry', 'सूखी ब्लूबेरी'],
  ['dried strawberry', 'सूखी स्ट्रॉबेरी'],
  ['dried mango', 'सूखा आम'],
  ['dried pineapple', 'सूखा अनानास'],
  ['dried kiwi', 'सूखी कीवी'],
  ['dried coconut', 'copra', 'khopra', 'खोपरा'],
  ['desiccated coconut', 'नारियल बुरादा'],
  ['dry dates', 'chuara', 'छुहारा'],
  ['dried banana', 'banana chips', 'केले के चिप्स'],
  ['prunes', 'dried plum', 'सूखा आलूबुखारा'],
  ['dried mulberry', 'सूखा शहतूत'],
  ['dried amla', 'सूखा आंवला'],
  ['dried jackfruit', 'सूखा कटहल'],
  ['mixed dry fruits', 'dry fruit mix', 'मिश्रित मेवा'],
  ['trail mix', 'nuts mix'],

  // ==============================
  // NUTS & SEEDS
  // ==============================
  ['pecan', 'pecan nut'],
  ['hazelnut', 'filbert'],
  ['macadamia', 'macadamia nut'],
  ['brazil nut', 'brazil nuts'],
  ['pine nut', 'chilgoza', 'चिलगोजा'],
  ['chestnut', 'शाहबलूत'],
  ['peanut', 'groundnut', 'moongfali', 'मूंगफली'],
  ['roasted peanuts', 'bhuni moongfali'],
  ['fox nuts', 'makhana', 'मखाना'],
  ['lotus seeds', 'कमल के बीज'],
  ['pumpkin seeds', 'kaddu ke beej', 'कद्दू के बीज'],
  ['sunflower seeds', 'सूरजमुखी के बीज'],
  ['chia seeds', 'चिया'],
  ['flax seeds', 'alsi', 'अलसी'],
  ['sesame seeds', 'til', 'तिल'],
  ['white sesame', 'सफेद तिल'],
  ['black sesame', 'काले तिल'],
  ['melon seeds', 'magaz', 'मगज'],
  ['watermelon seeds', 'तरबूज के बीज'],
  ['basil seeds', 'sabja', 'तुकमरिया'],
  ['hemp seeds', 'भांग के बीज'],
  ['poppy seeds', 'khus khus', 'खसखस'],
  ['mustard seeds', 'sarson dana', 'राई', 'सरसों दाना'],

  // ==============================
  // SPICES & MASALA
  // ==============================
  ['cumin', 'jeera', 'जीरा'],
  ['black cumin', 'shahi jeera', 'शाही जीरा'],
  ['coriander seeds', 'sabut dhania', 'धनिया बीज'],
  ['turmeric powder', 'haldi powder', 'हल्दी पाउडर'],
  ['red chilli powder', 'lal mirch powder', 'लाल मिर्च पाउडर'],
  ['black pepper', 'kali mirch', 'काली मिर्च'],
  ['white pepper', 'सफेद मिर्च'],
  ['cardamom', 'elaichi', 'इलायची'],
  ['green cardamom', 'hari elaichi', 'हरी इलायची'],
  ['black cardamom', 'badi elaichi', 'बड़ी इलायची'],
  ['cloves', 'laung', 'लौंग'],
  ['cinnamon', 'dalchini', 'दालचीनी'],
  ['bay leaf', 'tej patta', 'तेज पत्ता'],
  ['star anise', 'chakri phool', 'चक्र फूल'],
  ['nutmeg', 'jaiphal', 'जायफल'],
  ['mace', 'javitri', 'जावित्री'],
  ['fennel seeds', 'saunf', 'सौंफ'],
  ['fenugreek seeds', 'methi dana', 'मेथी दाना'],
  ['carom seeds', 'ajwain', 'अजवाइन'],
  ['asafoetida', 'hing', 'हींग'],
  ['dry mango powder', 'amchur', 'अमचूर'],
  ['dry ginger powder', 'sonth', 'सोंठ'],
  ['black salt', 'kala namak', 'काला नमक'],
  ['rock salt', 'sendha namak', 'सेंधा नमक'],
  ['garam masala', 'गरम मसाला'],
  ['chaat masala', 'चाट मसाला'],
  ['sambar masala', 'सांभर मसाला'],
  ['pav bhaji masala', 'पाव भाजी मसाला'],
  ['biryani masala', 'बिरयानी मसाला'],
  ['curry powder', 'करी पाउडर'],
  ['tandoori masala', 'तंदूरी मसाला'],
  ['kasuri methi', 'कसूरी मेथी'],
  ['oregano seasoning', 'oregano mix'],
  ['chilli flakes', 'red pepper flakes'],
  ['mixed herbs', 'इटालियन हर्ब्स'],

  // ==============================
  // GRAINS & CEREALS
  // ==============================
  ['rice', 'chawal', 'चावल'],
  ['basmati rice', 'बासमती चावल'],
  ['brown rice', 'भूरा चावल'],
  ['white rice', 'सफेद चावल'],
  ['red rice', 'लाल चावल'],
  ['black rice', 'forbidden rice'],
  ['sona masoori rice', 'सोना मसूरी'],
  ['parboiled rice', 'उबला चावल'],
  ['poha', 'flattened rice', 'चिवड़ा'],
  ['murmura', 'puffed rice', 'मुरमुरा'],
  ['puffed rice', 'लाई'],
  ['wheat', 'gehun', 'गेहूं'],
  ['whole wheat', 'atta wheat'],
  ['wheat flour', 'atta', 'आटा'],
  ['maida', 'refined flour', 'मैदा'],
  ['semolina', 'sooji', 'rava', 'सूजी', 'रवा'],
  ['broken wheat', 'dalia', 'दलिया'],
  ['oats', 'rolled oats', 'ओट्स'],
  ['quinoa', 'क्विनोआ'],
  ['barley', 'jau', 'जौ'],
  ['millet', 'bajra', 'बाजरा'],
  ['pearl millet', 'bajra'],
  ['finger millet', 'ragi', 'nachni', 'रागी'],
  ['sorghum', 'jowar', 'ज्वार'],
  ['foxtail millet', 'kangni'],
  ['little millet', 'kutki'],
  ['kodo millet', 'कोदो'],
  ['barnyard millet', 'sama', 'सांवा'],
  ['amaranth grain', 'rajgira', 'रामदाना'],
  ['buckwheat', 'kuttu', 'कुट्टू'],
  ['corn flour', 'makki atta', 'मक्की का आटा'],
  ['gram flour', 'besan', 'बेसन'],
  ['rice flour', 'chawal ka atta', 'चावल का आटा'],

  // ==============================
  // PULSES & LEGUMES
  // ==============================
  ['lentils', 'dal', 'दाल'],
  ['red lentils', 'masoor dal', 'मसूर दाल'],
  ['whole masoor', 'sabut masoor'],
  ['yellow lentils', 'moong dal', 'मूंग दाल'],
  ['green gram', 'moong', 'मूंग'],
  ['whole green gram', 'sabut moong'],
  ['black gram', 'urad', 'उड़द'],
  ['urad dal', 'उड़द दाल'],
  ['split urad', 'dhuli urad'],
  ['chickpeas', 'chana', 'छोले', 'चना'],
  ['kabuli chana', 'white chickpeas', 'काबुली चना'],
  ['black chickpeas', 'kala chana', 'काला चना'],
  ['split chickpeas', 'chana dal', 'चना दाल'],
  ['pigeon pea', 'toor dal', 'arhar dal', 'अरहर दाल', 'तूर दाल'],
  ['yellow peas', 'matar dal', 'पीली मटर'],
  ['green gram split', 'dhuli moong'],
  ['kidney beans', 'rajma', 'राजमा'],
  ['black kidney beans', 'काला राजमा'],
  ['soybeans', 'soya bean', 'सोयाबीन'],
  ['black eyed peas', 'lobia', 'लोबिया'],
  ['white peas', 'safed matar', 'सफेद मटर'],
  ['horse gram', 'kulthi', 'कुलथी'],
  ['moth beans', 'matki', 'मटकी'],
  ['sprouted moong', 'moong sprouts', 'अंकुरित मूंग'],
  ['sprouts', 'ankurit', 'अंकुरित'],

  // ==============================
  // CATEGORY SEARCH TERMS
  // ==============================
  ['fresh fruits', 'fresh fruit', 'ताजे फल'],
  ['fresh vegetables', 'fresh vegetable', 'ताजी सब्जियां'],
  ['exotic fruits', 'विदेशी फल'],
  ['exotic vegetables', 'विदेशी सब्जियां'],
  ['seasonal fruits', 'मौसमी फल'],
  ['seasonal vegetables', 'मौसमी सब्जियां'],
  ['organic fruits', 'जैविक फल'],
  ['organic vegetables', 'जैविक सब्जियां'],
  ['dry fruits and nuts', 'dried fruits', 'मेवा'],
  ['nuts and seeds', 'मसालेदार बीज'],
  ['leafy greens', 'saag', 'साग'],
  ['root vegetables', 'जड़ वाली सब्जियां'],
  ['salad vegetables', 'सलाद की सब्जियां'],
  ['herbs', 'जड़ी बूटी'],
  ['spices', 'masala', 'मसाले'],
  ['grains', 'cereals', 'अनाज'],
  ['pulses', 'legumes', 'दालें'],
];

// Each row = one thing, every way people type it. Add new names here.
export const SYNONYMS = [
  ['apple', 'seb', 'saib', 'sev', 'सेब', 'सेव'],
  ['mango', 'aam', 'आम'],
  ['banana', 'kela', 'केला', 'केले'],
  ['orange', 'santra', 'santara', 'narangi', 'संतरा', 'नारंगी'],
  ['mosambi', 'musambi', 'sweet lime', 'मौसंबी', 'मोसंबी'],
  ['grapes', 'angoor', 'angur', 'अंगूर'],
  ['pomegranate', 'anar', 'अनार'],
  ['papaya', 'papita', 'पपीता'],
  ['guava', 'amrud', 'amrood', 'अमरूद'],
  ['watermelon', 'tarbooz', 'tarbuj', 'तरबूज'],
  ['muskmelon', 'kharbuja', 'kharbooja', 'खरबूजा'],
  ['pear', 'nashpati', 'naashpati', 'नाशपाती'],
  ['plum', 'aloo bukhara', 'alubukhara', 'आलू बुखारा', 'आलूबुखारा'],
  ['peach', 'aadu', 'aaru', 'आड़ू'],
  ['apricot', 'khubani', 'khumani', 'खुबानी', 'खुमानी'],
  ['cherry', 'cherries', 'चेरी'],
  ['strawberry', 'स्ट्रॉबेरी'],
  ['kiwi', 'कीवी'],
  ['pineapple', 'ananas', 'अनानास'],
  ['litchi', 'lychee', 'leechi', 'लीची'],
  ['coconut', 'nariyal', 'नारियल'],
  ['lemon', 'nimbu', 'neembu', 'नींबू', 'निम्बू'],
  ['chikoo', 'chiku', 'sapota', 'चीकू'],
  ['custard apple', 'sitaphal', 'sharifa', 'सीताफल', 'शरीफा'],
  ['potato', 'aloo', 'alu', 'आलू'],
  ['onion', 'pyaz', 'pyaaz', 'pyaj', 'kanda', 'प्याज', 'प्याज़'],
  ['tomato', 'tamatar', 'टमाटर'],
  ['cauliflower', 'phool gobhi', 'phool gobi', 'gobhi', 'gobi', 'फूलगोभी', 'फूल गोभी', 'गोभी'],
  ['cabbage', 'patta gobhi', 'patta gobi', 'band gobhi', 'पत्ता गोभी', 'पत्तागोभी', 'बंद गोभी'],
  ['brinjal', 'baingan', 'baigan', 'eggplant', 'बैंगन'],
  ['lady finger', 'ladyfinger', 'okra', 'bhindi', 'भिंडी'],
  ['carrot', 'gajar', 'गाजर'],
  ['radish', 'mooli', 'muli', 'मूली'],
  ['beetroot', 'chukandar', 'चुकंदर'],
  ['cucumber', 'kheera', 'khira', 'खीरा'],
  ['bottle gourd', 'lauki', 'loki', 'ghiya', 'लौकी', 'घीया'],
  ['bitter gourd', 'karela', 'करेला'],
  ['ridge gourd', 'torai', 'turai', 'tori', 'तोरई', 'तोरी'],
  ['pumpkin', 'kaddu', 'कद्दू'],
  ['spinach', 'palak', 'पालक'],
  ['coriander', 'dhania', 'dhaniya', 'धनिया'],
  ['mint', 'pudina', 'पुदीना'],
  ['fenugreek', 'methi', 'मेथी'],
  ['mustard leaves', 'sarson', 'सरसों'],
  ['green chilli', 'chilli', 'chili', 'mirch', 'mirchi', 'hari mirch', 'मिर्च', 'हरी मिर्च'],
  ['capsicum', 'shimla mirch', 'bell pepper', 'शिमला मिर्च'],
  ['ginger', 'adrak', 'अदरक'],
  ['garlic', 'lehsun', 'lahsun', 'लहसुन'],
  ['green peas', 'peas', 'matar', 'mutter', 'मटर'],
  ['beans', 'french beans', 'fali', 'phali', 'बीन्स', 'फली'],
  ['broccoli', 'ब्रोकली', 'ब्रोकोली'],
  ['mushroom', 'khumb', 'मशरूम', 'खुम्ब'],
  ['sweet potato', 'shakarkand', 'शकरकंद'],
  ['corn', 'bhutta', 'makka', 'भुट्टा', 'मक्का'],
  ['jackfruit', 'kathal', 'कटहल'],
  ['amla', 'gooseberry', 'आंवला', 'आँवला'],
  ['fruits', 'fruit', 'fal', 'phal', 'फल'],
  ['vegetables', 'vegetable', 'sabji', 'sabzi', 'subzi', 'सब्जी', 'सब्ज़ी', 'सब्जियां'],
  ['dry fruits', 'mewa', 'मेवा', 'ड्राई फ्रूट'],
  ['walnut', 'akhrot', 'अखरोट'],
  ['almond', 'badam', 'बादाम'],
];

export const ALL_SYNONYMS = [
  ...SYNONYMS,
  ...EXTRA_SYNONYMS,
];

const DEVANAGARI = /[ऀ-ॿ]/;

export const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/़/g, '').normalize('NFC') // drop nukta: प्याज़ = प्याज
  .replace(/ँ/g, 'ं') // chandrabindu = anusvara: आँवला = आंवला
  .toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
  .trim()
  .slice(0, 80);

const CONSONANTS = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const VOWELS = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri', ऑ: 'o' };
const MATRAS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o' };

// Rough Devanagari → Latin, so words missing from SYNONYMS still match English names
export function transliterate(word) {
  const chars = [...word];
  let out = '';
  chars.forEach((c, i) => {
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const next = chars[i + 1];
      if (next && !MATRAS[next] && next !== '्') out += 'a';
    } else out += VOWELS[c] || MATRAS[c] || (c === 'ं' ? 'n' : /[a-z0-9]/.test(c) ? c : '');
  });
  return out;
}

// Consonant skeleton: "brokali" and "broccoli" give the same key
export function phonetic(word) {
  const w = word.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/ck|c(?!h)|q/g, 'k').replace(/(.)\1+/g, '$1');
  return w[0] + w.slice(1).replace(/[aeiouy]/g, '');
}

// Damerau-Levenshtein, stops early once the limit is crossed
export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}
const allowedTypos = (w) => (w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0);

const GROUPS = ALL_SYNONYMS.map((g) => g.map(normalize));

// Alternatives for one query unit (word or phrase). loose = typos/sound-alike allowed
function expand(text) {
  const alts = new Map();
  const add = (t, weight, loose = false) => {
    const old = alts.get(t);
    if (!old || old.weight < weight) alts.set(t, { text: t, weight, loose });
  };
  add(text, 1, true);
  if (DEVANAGARI.test(text)) add(text.split(' ').map(transliterate).join(' '), 0.9, true);

  const addGroup = (group, weight) => group.forEach((t) => add(t, weight));
  const exact = GROUPS.filter((g) => g.includes(text));
  if (exact.length) exact.forEach((g) => addGroup(g, 0.95));
  else {
    // still typing ("से" → सेब) or a typo ("tamatr")
    const min = DEVANAGARI.test(text) ? 2 : 3;
    for (const g of GROUPS) {
      if (text.length >= min && g.some((t) => t.startsWith(text))) addGroup(g, 0.7);
      else if (g.some((t) => allowedTypos(text) && t.length >= 4 && distance(text, t, allowedTypos(text)) <= allowedTypos(text))) addGroup(g, 0.55);
    }
  }
  return [...alts.values()];
}

// "shimla mirch" must stay one unit, "red apple" becomes two
export function parseQuery(q) {
  const words = normalize(q).split(' ').filter(Boolean).slice(0, 6);
  const units = [];
  for (let i = 0; i < words.length;) {
    let size = 1;
    for (let n = Math.min(3, words.length - i); n > 1; n--) {
      const phrase = words.slice(i, i + n).join(' ');
      if (GROUPS.some((g) => g.includes(phrase))) { size = n; break; }
    }
    units.push(expand(words.slice(i, i + size).join(' ')));
    i += size;
  }
  return units;
}

function wordScore(word, tokens, loose) {
  let best = 0;
  for (const t of tokens) {
    if (t === word) return 1;
    if (word.length >= 2 && t.startsWith(word)) best = Math.max(best, 0.8);
    else if (loose && allowedTypos(word)) {
      if (distance(word, t, allowedTypos(word)) <= allowedTypos(word)) best = Math.max(best, 0.6);
      else if (!DEVANAGARI.test(word) && phonetic(word).length >= 3 && phonetic(word) === phonetic(t)) best = Math.max(best, 0.5);
    }
  }
  return best;
}

function unitScore(alts, doc) {
  let best = 0;
  for (const { text, weight, loose } of alts) {
    const words = text.split(' ').filter(Boolean);
    if (!words.length) continue;
    for (const [tokens, fieldWeight] of [[doc.name, 10], [doc.tags, 6], [doc.other, 2]]) {
      const score = Math.min(...words.map((w) => wordScore(w, tokens, loose)));
      best = Math.max(best, score * weight * fieldWeight);
    }
  }
  return best;
}

const tokens = (s) => normalize(s).split(' ').filter(Boolean);

export const toDoc = (p) => ({
  id: String(p._id),
  name: tokens(p.name),
  tags: [...(p.tags || []), ...(p.badges || [])].flatMap(tokens), // "imported", "new arrival" also work
  other: tokens(`${p.shortDescription || ''} ${p.category?.name || ''}`),
});

// All words must match. If nothing does, fall back to "any word"
export function rank(q, docs) {
  const units = parseQuery(q);
  if (!units.length) return [];
  const scored = docs.map((d) => {
    const scores = units.map((u) => unitScore(u, d));
    const hits = scores.filter(Boolean).length;
    const starts = d.name.join(' ').startsWith(normalize(q)) ? 5 : 0;
    return { id: d.id, hits, score: scores.reduce((a, b) => a + b, 0) + starts };
  });
  let found = scored.filter((s) => s.hits === units.length);
  if (!found.length) found = scored.filter((s) => s.hits);
  return found.sort((a, b) => b.score - a.score);
}
