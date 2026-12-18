/* Optional field per test: "video_url": "https://www.youtube.com/watch?v=XXXXXXXXXXX"
   With it, the test's card on diagnostics.html shows a "View Details" button that opens the plain-English
   explanation and plays the video in place. Without it the card stays exactly as it is. */
window.DIAG = [
  {
    "test": "CBC",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for anemia and infection",
    "symptoms": [
      "Fatigue",
      "Headache",
      "Migraine",
      "Immune Weakness",
      "Frequent Infections",
      "Fever",
      "Bruising Easily",
      "Low Energy",
      "Cold",
      "Eczema",
      "Postpartum Recovery",
      "Pregnancy Discomfort",
      "Underweight",
      "Fainting / Passing Out",
      "Blood in Stool",
      "Balance Issues",
      "Vertigo",
      "Ringing in Ears"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Think of a CBC as a general roll call for your blood cells. It checks your red cells, white cells, and platelets to make sure your immune system is happy and you're not running low on iron or fighting off a hidden bug.",
    "video_url": "https://www.youtube.com/watch?v=Mj1I9fIwCuw"
  },
  {
    "test": "Lipid Profile",
    "profile": "Low Risk;Metabolic;Cardiovascular;Cardiometabolic",
    "gender": "All",
    "age": ">30",
    "note": "Checks cholesterol and triglycerides",
    "symptoms": [
      "High Cholesterol",
      "Poor Circulation",
      "Chest Pain",
      "Ringing in Ears"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "This is the classic 'good vs. bad' cholesterol check. It measures the fats in your blood to help keep your heart healthy and make sure your arteries stay clear of any traffic jams."
  },
  {
    "test": "Vitamin D",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Monitors bone and immune health",
    "symptoms": [
      "Vitamin D Deficiency",
      "Fatigue",
      "Headache",
      "Migraine",
      "Stress",
      "Back Pain",
      "Muscle Weakness",
      "Depression",
      "Hair Loss",
      "Immune Weakness",
      "Frequent Infections",
      "Joint Stiffness",
      "Poor Concentration",
      "Brain Fog",
      "Low Energy",
      "Osteoporosis",
      "Sciatica",
      "Weak Core"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "The 'sunshine vitamin' test! It checks if you have enough Vitamin D, which is super important for keeping your bones strong, your mood up, and your immune system ready to fight.",
    "video_url": "https://www.youtube.com/watch?v=8pt8OafMKQw"
  },
  {
    "test": "Thyroid Function Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Detects thyroid imbalance",
    "symptoms": [
      "Fatigue",
      "Headache",
      "Migraine",
      "Stress",
      "Weight Loss",
      "Overweight",
      "Cold Intolerance",
      "Heat Intolerance",
      "Hair Loss",
      "Dry Skin",
      "Constipation",
      "Irritability",
      "Mood Swings",
      "Brain Fog",
      "Thyroid Disorder",
      "Anxiety",
      "Carpal Tunnel",
      "Frozen Shoulder",
      "Postpartum Recovery",
      "Underweight",
      "Sweaty Hands"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Your thyroid is basically your body's thermostat. This test checks if it's running too hot or too cold, which can explain things like unexplained fatigue, weight changes, or feeling constantly chilly.",
    "video_url": "https://www.youtube.com/watch?v=KactxwTX4ZQ"
  },
  {
    "test": "Basic Metabolic Panel",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Evaluates your metabolism, kidney and electrolyte balance",
    "symptoms": [
      "Fatigue",
      "Headache",
      "Migraine",
      "Nausea",
      "Vomiting",
      "Muscle Weakness",
      "Underweight",
      "Pregnancy Discomfort"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "A great all-in-one snapshot of your body's engine. It checks your blood sugar, your hydration (electrolytes), and makes sure your kidneys are filtering waste properly."
  },
  {
    "test": "Iron Studies",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Detects iron deficiency or overload",
    "symptoms": [
      "Iron Deficiency",
      "Fatigue",
      "Headache",
      "Migraine",
      "Hair Loss",
      "Low Energy",
      "Blood in Stool",
      "Balance Issues",
      "Vertigo",
      "Ringing in Ears",
      "Mouth Ulcers",
      "Postpartum Recovery"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "This checks your body's iron supply. It looks at how much iron you have in the bank and whether it's actually getting delivered to where you need it for energy."
  },
  {
    "test": "Urinalysis",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for kidney and urinary tract health",
    "symptoms": [
      "Urinary Tract Infection",
      "Frequent Urination",
      "Kidney Stones",
      "Pregnancy Discomfort"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Urine sample",
    "prep": "None (midstream, clean-catch)",
    "extended_info": "A simple pee test that tells us a surprising amount about what your kidneys are flushing out. It’s great for catching early signs of urinary bugs, kidney issues, or even how your body handles sugar."
  },
  {
    "test": "Electrolyte Panel",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Checks sodium",
    "symptoms": [
      "Muscle Weakness",
      "Leg Cramps",
      "Heart Palpitations",
      "Nausea",
      "Vomiting"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Checks your body's internal spark plugs—like sodium and potassium. If you've been having muscle cramps, feeling dizzy, or are just super dehydrated, this tells us what needs topping up."
  },
  {
    "test": "Calcium Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Monitors bone and heart health",
    "symptoms": [
      "Calcium Deficiency",
      "Back Pain",
      "Muscle Weakness",
      "Osteoporosis",
      "Leg Cramps"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Not just for strong bones! Calcium acts like a messenger for your muscles and nerves. This checks if you have exactly the right amount floating in your blood to keep everything firing smoothly."
  },
  {
    "test": "Vitamin B12",
    "profile": "Low Risk;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Detects deficiency common in restricted diets",
    "symptoms": [
      "B12 Deficiency",
      "Fatigue",
      "Headache",
      "Migraine",
      "Stress",
      "Numbness or Tingling",
      "Memory Loss",
      "Poor Concentration",
      "Brain Fog",
      "Low Energy",
      "Balance Issues",
      "Vertigo",
      "Ringing in Ears",
      "Mouth Ulcers"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "B12 is brain and nerve fuel. If you're feeling unusually tired, foggy, or getting weird tingling in your hands and feet, this test checks if your tank is running low.",
    "video_url": "https://www.youtube.com/watch?v=8pt8OafMKQw"
  },
  {
    "test": "Folic Acid",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Checks for anemia risk",
    "symptoms": [
      "Fatigue",
      "Low Energy"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Folic acid (Vitamin B9) helps your body build fresh, healthy cells. It's especially famous for supporting pregnancy, but everyone needs it to keep their energy up and their blood cells happy."
  },
  {
    "test": "ESR",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Inflammation marker",
    "symptoms": [
      "Inflammation",
      "Arthritis",
      "Joint Stiffness",
      "Fever",
      "Fatigue",
      "Neck Pain",
      "Shoulder Pain",
      "Psoriasis",
      "Plantar Fasciitis"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A simple inflammation radar. It measures how quickly your red blood cells settle in a tube—if they fall too fast, it's a hint that there's some hidden inflammation or stress somewhere in your body."
  },
  {
    "test": "CRP",
    "profile": "Low Risk;Metabolic",
    "gender": "All",
    "age": "All",
    "note": "Detects systemic inflammation",
    "symptoms": [
      "Inflammation",
      "Arthritis",
      "Joint Stiffness",
      "Fever",
      "Fatigue",
      "Neck Pain",
      "Shoulder Pain",
      "Psoriasis",
      "Sciatica",
      "Gut Health",
      "Cold",
      "Plantar Fasciitis"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Your liver releases CRP when something is irritating your body. It's a quick, sensitive way to spot active inflammation, whether it's from a stiff joint, an infection, or even heart stress."
  },
  {
    "test": "Homocysteine",
    "profile": "Low Risk;Cardiovascular",
    "gender": "All",
    "age": ">30",
    "note": "Cardiovascular risk marker",
    "symptoms": [
      "High Cholesterol",
      "Poor Circulation"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "Homocysteine is an amino acid that can irritate your blood vessels if it builds up too much. Checking it helps us peek at your long-term heart health and make sure your B-vitamins are doing their job."
  },
  {
    "test": "Uric Acid",
    "profile": "Low Risk;Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Gout and metabolic syndrome marker",
    "symptoms": [
      "Knee Pain",
      "Arthritis",
      "Joint Stiffness",
      "Plantar Fasciitis",
      "Foot Pain",
      "Toe Pain"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Uric acid is a normal waste product, but if your body makes too much (or doesn't clear it out), it can crystallize in your joints and cause achy toes or gout. This test catches that buildup early."
  },
  {
    "test": "Liver Function Tests",
    "profile": "Metabolic;Cardiometabolic;Cardiovascular",
    "gender": "All",
    "age": ">30",
    "note": "Screens for liver health",
    "symptoms": [
      "Fatigue",
      "Bloating",
      "Indigestion",
      "Itching",
      "Loss of Appetite",
      "Nausea",
      "Fatty Liver",
      "Liver Disorder",
      "Acid Reflux",
      "Gut Health",
      "Pancreatitis",
      "Muscle Weakness",
      "Back Pain"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "A full report card for your liver! It checks the enzymes and proteins your liver makes to ensure your body's main detox factory is happy and not overworked.",
    "video_url": "https://www.youtube.com/watch?v=iWwVY1wha4U"
  },
  {
    "test": "Kidney Function Tests",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Detects kidney disease",
    "symptoms": [
      "Edema",
      "Fatigue",
      "Frequent Urination",
      "High Blood Pressure",
      "Swelling"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw (sometimes with urine)",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Your kidneys are your body's natural water filters. This panel checks if they are smoothly clearing out waste products or if they're starting to get a little clogged up."
  },
  {
    "test": "Fasting Glucose",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Detects diabetes risk",
    "symptoms": [
      "Fatigue",
      "Frequent Urination",
      "Excessive Thirst",
      "Sugar Cravings",
      "Diabetes",
      "Carpal Tunnel",
      "Sweaty Hands",
      "Plantar Fasciitis",
      "Blurry Vision",
      "Fainting / Passing Out",
      "Obesity",
      "Overweight",
      "PCOS"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "The classic blood sugar check. By testing you after you've fasted, it shows exactly how well your body handles sugar when it's at rest, giving a great early heads-up on diabetes risk."
  },
  {
    "test": "HbA1c",
    "profile": "Metabolic;Cardiometabolic",
    "gender": "All",
    "age": "30-50;>50",
    "note": "Measures long-term glucose control",
    "symptoms": [
      "Fatigue",
      "Frequent Urination",
      "Excessive Thirst",
      "Sugar Cravings",
      "Diabetes",
      "Frozen Shoulder",
      "Sweaty Hands",
      "Plantar Fasciitis",
      "Blurry Vision"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Instead of just a single snapshot, HbA1c looks at the 'sugar coating' on your red blood cells to give us a 90-day average of your blood sugar. It's the ultimate 'no cheating' test for metabolic health."
  },
  {
    "test": "OGTT",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Oral glucose tolerance test",
    "symptoms": [
      "Fatigue",
      "Sugar Cravings",
      "Frequent Urination",
      "Diabetes"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw (Multiple)",
    "prep": "Fasting (8-12 hours), then drink a glucose liquid",
    "extended_info": "A bit more involved than a regular blood sugar check. You drink a sweet liquid, and we draw your blood a few times over a couple of hours to see exactly how well your body clears the sugar."
  },
  {
    "test": "Insulin",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Detects insulin resistance",
    "symptoms": [
      "Sugar Cravings",
      "Emotional Eating",
      "Fatigue",
      "Obesity",
      "Overweight",
      "PCOS"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "Checking insulin tells us how hard your pancreas is working to keep your blood sugar normal. If it's working overtime to push sugar into your cells, it's an early clue for insulin resistance."
  },
  {
    "test": "C-Peptide",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Assesses pancreatic function",
    "symptoms": [
      "Fatigue",
      "Sugar Cravings",
      "Diabetes"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "A specialized test that measures exactly how much natural insulin your pancreas is still making. It helps doctors easily tell the difference between different types of diabetes."
  },
  {
    "test": "Microalbuminuria",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Early kidney damage marker",
    "symptoms": [
      "Edema",
      "High Blood Pressure",
      "Diabetes",
      "Swelling"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Urine sample",
    "prep": "None",
    "extended_info": "A simple pee test that looks for tiny amounts of protein. It's a fantastic early warning system to make sure your kidneys aren't feeling the strain from high blood pressure or sugar."
  },
  {
    "test": "Lipid Subfractions",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Advanced cholesterol profiling",
    "symptoms": [
      "High Cholesterol"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "Think of this as a high-definition version of a cholesterol test. It looks at the actual size and density of your cholesterol particles to give a much deeper look at your heart risk."
  },
  {
    "test": "Apolipoprotein B",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Cardiovascular risk marker",
    "symptoms": [
      "High Cholesterol"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "ApoB is the actual protein that carries 'bad' cholesterol through your blood. Counting these carriers often gives a more accurate picture of your heart health than standard cholesterol tests."
  },
  {
    "test": "Lp(a)",
    "profile": "Metabolic;Cardiovascular",
    "gender": "All",
    "age": ">30",
    "note": "Genetic cholesterol risk marker",
    "symptoms": [
      "High Cholesterol"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "A special, genetically inherited type of 'sticky' cholesterol. You usually only need to check this once in your life to see if you have a hidden family risk for heart disease."
  },
  {
    "test": "Creatinine",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Kidney function marker",
    "symptoms": [
      "Edema",
      "Fatigue",
      "Swelling",
      "High Blood Pressure"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A normal waste product from everyday muscle wear and tear. Your kidneys usually filter it out perfectly, so measuring it tells us exactly how well those filters are working."
  },
  {
    "test": "Troponin",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Heart attack marker",
    "symptoms": [
      "Chest Pain",
      "Heart Palpitations"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A protein released when the heart muscle is stressed or injured. It's usually checked right away if you're having chest pain to make sure your heart is okay."
  },
  {
    "test": "BNP",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Heart failure marker",
    "symptoms": [
      "Shortness of Breath",
      "Edema",
      "Fatigue",
      "Swelling"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A hormone your heart releases when it's working too hard or feeling stretched. It's a great test to check if shortness of breath is coming from your heart or your lungs."
  },
  {
    "test": "ECG",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Detects heart rhythm issues",
    "symptoms": [
      "Chest Pain",
      "Heart Palpitations",
      "Shortness of Breath",
      "Vertigo",
      "Fainting / Passing Out"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam (Skin sensors)",
    "prep": "None",
    "extended_info": "An electrocardiogram is a quick, painless test that records the electrical signals in your heart. It's the standard go-to for checking your heart rhythm and catching palpitations."
  },
  {
    "test": "Stress Test",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Assesses heart under exertion",
    "symptoms": [
      "Chest Pain",
      "Shortness of Breath"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Physical exam (Treadmill/Bike)",
    "prep": "Wear comfortable clothes, avoid caffeine",
    "extended_info": "We put you on a treadmill or bike and monitor your heart while it works hard. It helps uncover hidden blood flow issues that only show up when you're exercising."
  },
  {
    "test": "Echocardiogram",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Ultrasound of heart function",
    "symptoms": [
      "Shortness of Breath",
      "Heart Palpitations",
      "Edema",
      "Fatigue",
      "Swelling"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Imaging (Ultrasound)",
    "prep": "None",
    "extended_info": "An ultrasound for your heart! It uses sound waves to create a moving picture, letting us see exactly how well your heart valves are working and how strongly the muscle is pumping."
  },
  {
    "test": "Blood Pressure Monitoring",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": "All",
    "note": "Identifies hypertension",
    "symptoms": [
      "High Blood Pressure",
      "Low Blood Pressure",
      "Headache",
      "Vertigo",
      "Stress",
      "Blurry Vision",
      "Fainting / Passing Out",
      "Ringing in Ears"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam",
    "prep": "Sit quietly for 5 minutes beforehand",
    "extended_info": "The classic arm-squeeze test. It measures how hard your blood is pushing against your artery walls. It is one of the fastest, easiest ways to catch hidden stress on your heart."
  },
  {
    "test": "Chest X-ray",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Screens for lung and heart enlargement",
    "symptoms": [
      "Shortness of Breath",
      "Chest Pain",
      "Bronchitis",
      "Chronic Cough"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 2,
    "sample_type": "Imaging (X-ray)",
    "prep": "None",
    "extended_info": "A quick snapshot of the inside of your chest. It helps doctors make sure your heart is the right size and that your lungs are clear and healthy."
  },
  {
    "test": "Spirometry",
    "profile": "Cardiovascular;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Evaluates lung function",
    "symptoms": [
      "Shortness of Breath",
      "Asthma",
      "Bronchitis",
      "Chronic Cough"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Physical exam (Breathing)",
    "prep": "None",
    "extended_info": "A simple breathing test where you blow hard into a tube. It shows exactly how much air your lungs can hold and how quickly you can empty them out."
  },
  {
    "test": "Pulse Oximetry",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": "All",
    "note": "Checks oxygen saturation",
    "symptoms": [
      "Shortness of Breath"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam (Sensor)",
    "prep": "None",
    "extended_info": "That little clip they put on your finger! It shines a light through your skin to instantly check how well oxygen is making its way from your lungs to the rest of your body."
  },
  {
    "test": "Holter Monitor",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "24-hour ECG monitoring",
    "symptoms": [
      "Heart Palpitations",
      "Chest Pain",
      "Fainting / Passing Out"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Wearable sensor",
    "prep": "Shower beforehand (you cannot get the device wet)",
    "extended_info": "Think of it as a portable ECG. You wear it for 24 to 48 hours to record your heart's rhythm as you go about your normal day, catching flutters that might hide during a quick office visit."
  },
  {
    "test": "Coronary Calcium Score",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Detects coronary artery calcification",
    "symptoms": [
      "Chest Pain",
      "High Cholesterol"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 2,
    "sample_type": "Imaging (CT Scan)",
    "prep": "Avoid caffeine before the test",
    "extended_info": "A fast, specialized CT scan that looks for hardened plaque inside your heart's arteries. It is a fantastic tool to figure out your true, personalized risk for heart disease."
  },
  {
    "test": "CT Angiography",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">50",
    "note": "Advanced heart vessel imaging",
    "symptoms": [
      "Chest Pain"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 3,
    "sample_type": "Imaging (CT with contrast)",
    "prep": "Fasting (a few hours), IV placement",
    "extended_info": "A high-tech 3D scan of your heart and blood vessels. We use a special dye to make your arteries light up on the screen, letting us see exactly where blood flow might be getting pinched."
  },
  {
    "test": "Ankle-Brachial Index",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Detects peripheral artery disease",
    "symptoms": [
      "Leg Pain",
      "Poor Circulation",
      "Varicose Veins",
      "Numbness or Tingling",
      "Foot Pain"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Physical exam",
    "prep": "None",
    "extended_info": "A simple check that compares the blood pressure in your ankle to the pressure in your arm. If the ankle pressure is lower, it's a hint that your leg arteries might be narrowing."
  },
  {
    "test": "PSA",
    "profile": "Age Specific;Low Risk",
    "gender": "Male",
    "age": ">50",
    "note": "Prostate cancer screening",
    "symptoms": [
      "Frequent Urination"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "Avoid intense exercise (like cycling) 48 hours prior",
    "extended_info": "The Prostate-Specific Antigen test checks a protein made by the prostate. It is a baseline screening tool used to check for prostate inflammation, enlargement, or early signs of cancer."
  },
  {
    "test": "Testosterone",
    "profile": "Low Risk;Cardiometabolic",
    "gender": "Male",
    "age": "All",
    "note": "Checks hormone balance",
    "symptoms": [
      "Low Energy",
      "Skin Acne",
      "Infertility",
      "Overtraining"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Morning draw recommended (before 10 AM)",
    "extended_info": "Checks your main male sex hormone. Since testosterone levels naturally peak in the morning and affect energy, mood, and muscle recovery, we usually want to draw this one early."
  },
  {
    "test": "Scrotal Ultrasound",
    "profile": "Cardiometabolic",
    "gender": "Male",
    "age": ">40",
    "note": "Detects testicular abnormalities",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Imaging (Ultrasound)",
    "prep": "None",
    "extended_info": "A quick, painless ultrasound that uses sound waves to check the health of the testicles and surrounding tissues, looking for fluid, swelling, or lumps."
  },
  {
    "test": "Mammography",
    "profile": "Female Specific;Age Specific;Low Risk",
    "gender": "Female",
    "age": ">40",
    "note": "Breast cancer screening",
    "symptoms": [
      "Palpable Lump"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 1,
    "sample_type": "Imaging (X-ray)",
    "prep": "Do not wear deodorant or powder on the day of the exam",
    "extended_info": "A specialized X-ray for the breasts. It is the gold standard for catching early signs of breast changes long before they can be felt during a normal physical exam."
  },
  {
    "test": "Pap Smear",
    "profile": "Female Specific;Low Risk",
    "gender": "Female",
    "age": ">21",
    "note": "Cervical cancer screening",
    "symptoms": [
      "Menstrual Pain"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam (Swab)",
    "prep": "Avoid scheduling during your period",
    "extended_info": "A gentle swab of the cervix during a pelvic exam. It looks for early cell changes so we can keep things healthy and catch any issues years before they turn into cervical cancer."
  },
  {
    "test": "CA-125",
    "profile": "Female Specific",
    "gender": "Female",
    "age": ">40",
    "note": "Ovarian cancer marker",
    "symptoms": [
      "Bloating",
      "Palpable Lump"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A blood test that looks for a specific protein. While it's mainly used to monitor ovarian cancer, it can also go up for benign reasons like endometriosis or a normal menstrual cycle."
  },
  {
    "test": "Bone Density (DEXA)",
    "profile": "Low Risk;Metabolic",
    "gender": "Female",
    "age": ">50",
    "note": "Osteoporosis risk",
    "symptoms": [
      "Osteoporosis",
      "Back Pain",
      "Poor Posture",
      "Menopause Symptoms",
      "Joint Stiffness",
      "Hip Pain",
      "Slouching"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 1,
    "sample_type": "Imaging (Low-dose X-ray)",
    "prep": "Stop calcium supplements 24 hours before",
    "extended_info": "A super-fast, low-dose X-ray that checks how dense and strong your bones are. It is the absolute best way to catch osteoporosis early and protect your skeleton."
  },
  {
    "test": "FSH/LH",
    "profile": "Female Specific",
    "gender": "Female",
    "age": "All",
    "note": "Hormone balance",
    "symptoms": [
      "Menstrual Pain",
      "Menopause Symptoms",
      "Hot Flashes",
      "Night Sweats",
      "Infertility",
      "PCOS",
      "Sweaty Hands"
    ],
    "exclusions": [
      "Currently pregnant",
      "Post-menopausal"
    ],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Timing depends on your menstrual cycle",
    "extended_info": "These are the messenger hormones your brain sends to your ovaries. Checking them helps us understand how your cycle is communicating, which is great for investigating irregular periods or fertility."
  },
  {
    "test": "Estradiol",
    "profile": "Female Specific",
    "gender": "Female",
    "age": "All",
    "note": "Estrogen levels",
    "symptoms": [
      "Mood Swings",
      "Menstrual Pain",
      "Menopause Symptoms",
      "Hot Flashes",
      "Night Sweats",
      "Infertility",
      "Sweaty Hands"
    ],
    "exclusions": [
      "Currently pregnant",
      "Post-menopausal"
    ],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Timing depends on your menstrual cycle",
    "extended_info": "Measures your primary form of estrogen. It's a key player in female health, and checking it helps uncover the 'why' behind mood shifts, cycle changes, or hot flashes."
  },
  {
    "test": "Progesterone",
    "profile": "Female Specific",
    "gender": "Female",
    "age": "All",
    "note": "Reproductive health",
    "symptoms": [
      "Menstrual Pain",
      "Mood Swings",
      "Infertility"
    ],
    "exclusions": [
      "Currently pregnant",
      "Post-menopausal"
    ],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Usually drawn mid-luteal phase (days 19-21)",
    "extended_info": "The 'calming' hormone that balances out estrogen and prepares the body for pregnancy. We test this at very specific times in your cycle to make sure you are ovulating properly."
  },
  {
    "test": "BRCA Genetic Test",
    "profile": "Female Specific",
    "gender": "Female",
    "age": ">30",
    "note": "Breast/ovarian cancer risk",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw or Saliva",
    "prep": "None",
    "extended_info": "A specialized DNA test that looks for inherited gene mutations. It is usually only recommended if you have a strong family history of breast or ovarian cancer."
  },
  {
    "test": "Colonoscopy",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">45",
    "note": "Colorectal cancer screening",
    "symptoms": [
      "Constipation",
      "Diarrhea",
      "Irritable Bowel Syndrome",
      "Hemorrhoids",
      "Gut Health",
      "Blood in Stool"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 1,
    "sample_type": "Procedure (Endoscopy)",
    "prep": "Liquid diet and bowel prep the day prior",
    "extended_info": "A doctor uses a small camera to look inside the colon. It is the most powerful tool we have to catch and prevent colon cancer, usually acting as a 10-year 'all clear' once it's done."
  },
  {
    "test": "FIT Test",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">45",
    "note": "Fecal occult blood test",
    "symptoms": [
      "Hemorrhoids",
      "Irritable Bowel Syndrome",
      "Ulcer",
      "Blood in Stool"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Stool sample",
    "prep": "None",
    "extended_info": "A super simple, at-home test that looks for tiny, hidden traces of blood in your stool. It is a fantastic, non-invasive first step for colon cancer screening."
  },
  {
    "test": "Sigmoidoscopy",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">45",
    "note": "Lower colon screening",
    "symptoms": [
      "Constipation",
      "Diarrhea",
      "Hemorrhoids",
      "Blood in Stool"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 2,
    "sample_type": "Procedure (Endoscopy)",
    "prep": "Liquid diet and bowel prep the day prior",
    "extended_info": "Like a mini-colonoscopy. It uses a small camera to check just the lower part of your colon. It's quicker and requires less prep, but still gives doctors a great look at your gut health."
  },
  {
    "test": "Eye Exam",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">40",
    "note": "Detects glaucoma",
    "symptoms": [
      "Eye Strain",
      "Eye Dryness",
      "Blurry Vision",
      "Watery Eyes"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam",
    "prep": "None",
    "extended_info": "A standard checkup for your vision and eye health. Beyond just seeing if you need glasses, it helps catch quiet issues like glaucoma or early signs of diabetes in your eyes."
  },
  {
    "test": "Hearing Test",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">50",
    "note": "Detects hearing loss",
    "symptoms": [
      "Hearing Loss",
      "Ringing in Ears"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam",
    "prep": "None",
    "extended_info": "A quick, painless check with some headphones to see exactly which pitches and volumes you might be missing. Great for keeping your ears sharp as you age."
  },
  {
    "test": "Cognitive Screening",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">60",
    "note": "Detects dementia risk",
    "symptoms": [
      "Memory Loss",
      "Poor Concentration",
      "Brain Fog",
      "Cognitive Decline"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Questionnaire/Exam",
    "prep": "None",
    "extended_info": "A friendly, conversational checkup for your memory and thinking skills. It's like a wellness check for your brain to catch any early signs of mental fog."
  },
  {
    "test": "Skin Cancer Screening",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">40",
    "note": "Detects melanoma",
    "symptoms": [
      "Skin Rash"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam",
    "prep": "None",
    "extended_info": "A head-to-toe look at your freckles and moles. A dermatologist simply checks your skin to make sure nothing is changing shape or acting suspicious."
  },
  {
    "test": "Dental Exam",
    "profile": "Age Specific",
    "gender": "All",
    "age": "All",
    "note": "Oral health",
    "symptoms": [
      "Dental Pain",
      "Jaw Pain",
      "Mouth Ulcers"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam",
    "prep": "None",
    "extended_info": "Your regular dentist visit! Beyond keeping your teeth clean, looking in your mouth actually gives doctors huge clues about your heart health and hidden inflammation."
  },
  {
    "test": "Sleep Study",
    "profile": "Age Specific;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Detects sleep apnea",
    "symptoms": [
      "Insomnia",
      "Snoring",
      "Fatigue"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Overnight monitoring",
    "prep": "None",
    "extended_info": "We monitor your breathing and heart rate while you snooze. It is the absolute best way to figure out why you're still exhausted after 8 hours or if you have sleep apnea."
  },
  {
    "test": "Allergy Panel",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Detects common allergies",
    "symptoms": [
      "Allergies",
      "Skin Rash",
      "Sinus Congestion",
      "Itching",
      "Eczema",
      "Chronic Cough"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw or Skin prick",
    "prep": "Stop antihistamines a few days prior",
    "extended_info": "Tired of sneezing? This test checks your blood or skin against common triggers like pollen, pet dander, or foods so you finally know exactly what to avoid."
  },
  {
    "test": "HIV Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for HIV infection",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw or Swab",
    "prep": "None",
    "extended_info": "A standard, confidential blood or saliva check to screen for the virus. Knowing your status is just a routine part of staying on top of your long-term health."
  },
  {
    "test": "Hepatitis B Surface Antigen",
    "profile": "Low Risk;Metabolic",
    "gender": "All",
    "age": "All",
    "note": "Screens for hepatitis B",
    "symptoms": [
      "Fatigue",
      "Loss of Appetite"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Checks if the Hepatitis B virus is currently hanging out in your liver. It's a key routine screen to protect your liver's long-term health."
  },
  {
    "test": "Hepatitis C Antibody",
    "profile": "Low Risk;Metabolic",
    "gender": "All",
    "age": "All",
    "note": "Screens for hepatitis C",
    "symptoms": [
      "Fatigue",
      "Loss of Appetite"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Looks to see if your immune system has ever had to fight off Hepatitis C. Since it often has no symptoms, a quick check keeps your liver safe."
  },
  {
    "test": "Tuberculosis Test",
    "profile": "Low Risk;Cardiovascular",
    "gender": "All",
    "age": "All",
    "note": "Screens for TB infection",
    "symptoms": [
      "Fever",
      "Fatigue"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Skin prick or Blood draw",
    "prep": "None",
    "extended_info": "A tiny skin prick or blood draw to check if you've been exposed to TB bacteria, even if you aren't actively coughing or feeling sick."
  },
  {
    "test": "Syphilis Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for syphilis",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A simple blood test to check for this common bacterial infection. Catching it early means it can be easily cleared up with standard antibiotics."
  },
  {
    "test": "Chlamydia Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for chlamydia",
    "symptoms": [
      "Urinary Tract Infection"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Urine sample or Swab",
    "prep": "None",
    "extended_info": "A completely painless urine test or quick swab. It's a super standard check for one of the most common, sneaky infections out there."
  },
  {
    "test": "Gonorrhea Test",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Screens for gonorrhea",
    "symptoms": [
      "Urinary Tract Infection"
    ],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Urine sample or Swab",
    "prep": "None",
    "extended_info": "Usually done right alongside a Chlamydia check using a simple urine sample. Quick, painless, and keeps your reproductive health on track."
  },
  {
    "test": "HPV Test",
    "profile": "Female Specific",
    "gender": "Female",
    "age": ">30",
    "note": "Detects HPV infection",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 1,
    "sample_type": "Physical exam (Swab)",
    "prep": "Avoid scheduling during your period",
    "extended_info": "A simple swab, usually done during a Pap smear. It looks for the specific strains of a common virus that can eventually cause cervical changes."
  },
  {
    "test": "Vitamin A",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Checks vision and immune health",
    "symptoms": [
      "Eye Dryness",
      "Dry Skin"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Checks your levels of this key nutrient. You need it for sharp vision, glowing skin, and a happy, healthy immune system."
  },
  {
    "test": "Vitamin E",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Antioxidant status",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Measures a powerful antioxidant in your blood that acts like a bodyguard for your cells, protecting them from damage and keeping your nerves healthy."
  },
  {
    "test": "Vitamin K",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Blood clotting health",
    "symptoms": [
      "Bruising Easily"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "This vitamin is the unsung hero of healthy blood clotting and bone strength. We check this if you're bruising easily or having trouble healing."
  },
  {
    "test": "Magnesium",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Electrolyte balance",
    "symptoms": [
      "Muscle Weakness",
      "Leg Cramps",
      "Restlessness",
      "Insomnia"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Checking your magnesium levels is great if your muscles are cramping or you can't sleep. It is the ultimate 'relaxation mineral' that helps your nerves and muscles chill out."
  },
  {
    "test": "Zinc",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Immune and metabolic health",
    "symptoms": [
      "Hair Loss",
      "Immune Weakness",
      "Frequent Infections",
      "Dandruff"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours) recommended",
    "extended_info": "Zinc is your immune system's best friend. This checks if you have enough of it to keep your skin clear, your hair healthy, and to help ward off those pesky seasonal colds."
  },
  {
    "test": "Selenium",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Antioxidant mineral",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "An essential trace mineral that acts like an antioxidant. It helps protect your cells from daily damage and keeps your thyroid running smoothly."
  },
  {
    "test": "Copper",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Trace mineral balance",
    "symptoms": [],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "Copper helps your body make energy and keeps your blood vessels and nerves healthy. We usually check this only if you have unusual nerve or blood issues."
  },
  {
    "test": "Iodine",
    "profile": "Low Risk",
    "gender": "All",
    "age": "All",
    "note": "Thyroid health",
    "symptoms": [
      "Thyroid Disorder",
      "Fatigue"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw or Urine sample",
    "prep": "None",
    "extended_info": "Iodine is the key ingredient your thyroid needs to make hormones. This checks if you're getting enough from your diet to keep your metabolism humming happily."
  },
  {
    "test": "Cortisol",
    "profile": "Metabolic;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Stress hormone marker",
    "symptoms": [
      "Stress",
      "Burnout",
      "Overweight",
      "Fatigue",
      "Insomnia",
      "Anxiety",
      "Sweaty Hands"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw or Saliva",
    "prep": "Morning draw (Usually 8 AM)",
    "extended_info": "The famous 'stress hormone'. Checking this first thing in the morning tells us if your body's stress-response system is functioning normally or if it is stuck in overdrive."
  },
  {
    "test": "DHEA-S",
    "profile": "Metabolic;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Adrenal function",
    "symptoms": [
      "Low Energy",
      "Burnout",
      "Skin Acne"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A hormone made by your adrenal glands. It's a great marker to see how well your body is managing long-term stress and keeping your other hormones balanced."
  },
  {
    "test": "Leptin",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Hormone linked to obesity",
    "symptoms": [
      "Emotional Eating",
      "Overweight",
      "Obesity"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "The 'fullness' hormone. If this is out of balance, your brain might not get the signal that you've eaten enough, which explains why you might always feel hungry."
  },
  {
    "test": "Adiponectin",
    "profile": "Metabolic",
    "gender": "All",
    "age": ">30",
    "note": "Metabolic health marker",
    "symptoms": [
      "Overweight",
      "Obesity"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "A hormone produced by your fat cells that actually helps burn fat and lower blood sugar. High levels are a fantastic sign of a healthy, efficient metabolism!"
  },
  {
    "test": "CK (Creatine Kinase)",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Muscle and heart enzyme",
    "symptoms": [
      "Muscle Weakness",
      "Sports Injury",
      "Sprain",
      "Strain",
      "Recovery Fatigue",
      "Overtraining",
      "Weak Core"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Blood draw",
    "prep": "Avoid heavy exercise 24 hours prior",
    "extended_info": "An enzyme found in your muscles. If you've been working out way too hard or have a sneaky muscle injury, CK levels will spike to let us know your muscles are stressed."
  },
  {
    "test": "Myoglobin",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Early heart attack marker",
    "symptoms": [
      "Muscle Weakness",
      "Sports Injury",
      "Recovery Fatigue"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw",
    "prep": "None",
    "extended_info": "A protein in your heart and skeletal muscles that catches oxygen. If it shows up in your blood, it usually means some muscle tissue has recently been injured or overworked."
  },
  {
    "test": "Pulmonary Function Test",
    "profile": "Cardiovascular;Cardiometabolic",
    "gender": "All",
    "age": "All",
    "note": "Lung health",
    "symptoms": [
      "Shortness of Breath",
      "Asthma",
      "Bronchitis"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Physical exam (Breathing)",
    "prep": "Don't smoke or eat a heavy meal before the test",
    "extended_info": "A complete workout for your lungs! You breathe into a special machine that measures exactly how well your lungs take in and release air."
  },
  {
    "test": "Arterial Blood Gas",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">40",
    "note": "Checks oxygen and CO2 balance",
    "symptoms": [
      "Shortness of Breath"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Blood draw (Artery)",
    "prep": "None",
    "extended_info": "Instead of taking blood from a vein, we take it directly from an artery to see exactly how much oxygen and carbon dioxide are currently circulating in your system."
  },
  {
    "test": "Carotid Ultrasound",
    "profile": "Cardiovascular",
    "gender": "All",
    "age": ">50",
    "note": "Detects carotid plaque",
    "symptoms": [
      "Vertigo",
      "Poor Circulation",
      "Numbness or Tingling"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Imaging (Ultrasound)",
    "prep": "None",
    "extended_info": "A simple sound-wave picture of the main arteries in your neck. It’s an incredibly easy, painless way to check for plaque and protect yourself against stroke risk."
  },
  {
    "test": "Abdominal Ultrasound",
    "profile": "Metabolic;Cardiometabolic",
    "gender": "All",
    "age": ">40",
    "note": "Detects fatty liver",
    "symptoms": [
      "Bloating",
      "Indigestion",
      "Gallstones",
      "Fatty Liver",
      "Gastritis",
      "Pancreatitis",
      "Ulcer",
      "Acid Reflux",
      "Chronic Cough"
    ],
    "exclusions": [],
    "clinical_tier": 2,
    "sample_type": "Imaging (Ultrasound)",
    "prep": "Fasting (8-12 hours)",
    "extended_info": "A painless ultrasound of your belly. It gives us a beautiful look at your liver, gallbladder, and kidneys to catch hidden issues like fatty liver or gallstones."
  },
  {
    "test": "CT Scan Abdomen",
    "profile": "Metabolic;Cardiometabolic",
    "gender": "All",
    "age": ">50",
    "note": "Advanced liver/kidney imaging",
    "symptoms": [
      "Weight Loss",
      "Loss of Appetite",
      "Bloating"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 3,
    "sample_type": "Imaging (CT Scan)",
    "prep": "Fasting (a few hours), you may need to drink a contrast fluid",
    "extended_info": "A highly detailed 3D picture of your internal organs. It's usually ordered to solve deeper belly mysteries that a regular ultrasound can't quite see clearly."
  },
  {
    "test": "MRI Brain",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">50",
    "note": "Detects neurological issues",
    "symptoms": [
      "Headache",
      "Migraine",
      "Memory Loss",
      "Balance Issues",
      "Vertigo"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 3,
    "sample_type": "Imaging (MRI)",
    "prep": "Remove all jewelry and metal objects",
    "extended_info": "A powerful magnet takes incredibly detailed pictures of your brain. We use it to investigate everything from severe headaches to memory changes without using any X-ray radiation."
  },
  {
    "test": "PET Scan",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">50",
    "note": "Cancer detection",
    "symptoms": [
      "Weight Loss",
      "Loss of Appetite"
    ],
    "exclusions": [
      "Currently pregnant"
    ],
    "clinical_tier": 3,
    "sample_type": "Imaging (PET Scan)",
    "prep": "Fasting (several hours), IV injection required",
    "extended_info": "A highly advanced scan that looks at your body at the cellular level. It’s typically reserved for tracking very specific conditions or looking for areas with unusually hyperactive cells."
  },
  {
    "test": "Bone Marrow Biopsy",
    "profile": "Age Specific",
    "gender": "All",
    "age": ">50",
    "note": "Hematological disorders",
    "symptoms": [
      "Fatigue",
      "Bruising Easily",
      "Frequent Infections"
    ],
    "exclusions": [],
    "clinical_tier": 3,
    "sample_type": "Procedure (Biopsy)",
    "prep": "Local anesthesia will be used",
    "extended_info": "A specialized procedure where a tiny sample of bone marrow is collected. It's only used when we need to figure out exactly why your body isn't producing healthy blood cells."
  }
]

