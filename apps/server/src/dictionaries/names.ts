const split = (s: string) => s.split("|").map((w) => w.trim());
export const cars = split(`
Alto|Swift|Baleno|Dzire|Wagon R|Celerio|Ertiga|Brezza|Jimny|Fronx|Ciaz|Ignis|Grand Vitara|S-Presso|Eeco|Omni|Zen|Ritz|Esteem|Kizashi|
Nexon|Safari|Harrier|Tiago|Tigor|Altroz|Punch|Nano|Indica|Indigo|Sierra|Sumo|Curvv|Hexa|Aria|Zest|Bolt|Thar|Scorpio|Bolero|Marazzo|Xylo|Kuv100|XUV700|
Creta|Venue|Santro|Verna|Elantra|Tucson|Exter|Grand i10|i20|Alcazar|Kona|Sonet|Seltos|Carens|Carnival|Sportage|Sorento|Picanto|Innova|Fortuner|Corolla|Camry|Prius|Supra|Land Cruiser|Hilux|Glanza|Yaris|Etios|RAV4|Urban Cruiser|
Honda City|Civic|Accord|Amaze|Jazz|Brio|Elevate|CR-V|Duster|Kwid|Triber|Kiger|Magnite|Micra|Sunny|Leaf|GT-R|Polo|Golf|Passat|Beetle|Tiguan|Vento|Virtus|Octavia|Superb|Rapid|Kushaq|Slavia|Kodiaq|
Mustang|Fiesta|Focus|EcoSport|Endeavour|Bronco|Ranger|Explorer|Wrangler|Cherokee|Compass|Defender|Discovery|Range Rover|Mini Cooper|Phantom|Ghost|Cullinan|Continental GT|Panamera|Cayenne|Macan|Taycan|Boxster|Aventador|Huracan|Urus|Gallardo|Chiron|Veyron|LaFerrari|Testarossa|Corvette|Camaro|Impala|Charger|Challenger|Model S|Model X|Model Y|Cybertruck`);
const firstNames =
  `Aarav Aakash Abhay Abhishek Aditya Advait Akash Akhil Aman Amit Anand Aniket Anil Anish Ankit Arjun Arun Aryan Ashish Ashok Atharv Avinash Ayush Bharat Bhavesh Chirag Darshan Deepak Dev Dhruv Dinesh Farhan Gaurav Gautam Gopal Harish Harsh Ishaan Jai Kabir Karan Karthik Keshav Krishna Kunal Lakshya Lalit Manish Manoj Mohan Mukesh Naman Naveen Neeraj Nikhil Nishant Om Pankaj Parth Pranav Rahul Raj Rajesh Ravi Rishi Rohan Rohit Sachin Sameer Sanjay Siddharth Suraj Varun Vijay Vikram Vishal Yash Zaid
Aadhya Aarti Aditi Aisha Akshara Alia Amrita Ananya Anjali Ankita Anu Anushka Aparna Arpita Asha Avni Bhavna Chitra Deepa Deepika Devika Diya Divya Farah Gayatri Geeta Hema Indira Ishita Jaya Jyoti Kajal Kavita Khushi Kiran Komal Kuldeep Kriti Lakshmi Leela Madhuri Meera Megha Muskan Naina Nandini Neha Nikita Nisha Pooja Prachi Prerna Priya Radha Rani Rashmi Rekha Rhea Riya Roshni Sakshi Sana Sandhya Sapna Sara Shreya Simran Sneha Sonal Sunita Suprita Swati Tara Trisha Uma Vaishali Vidya Zara`.split(
    /\s+/,
  );
// Keep each nickname together as a single, drawable prompt.
export const indianNames = firstNames.concat(
  split(`
Patang Bhaiya|Chashma Chacha|Bijli Didi|Laddoo Lal|Rocket Rani|Chaiwale Kaka|
Ghanti Guru|Kite Kumar|Gulab Mausi|Radio Raja|Cycle Chintu|Dholak Dada|
Jalebi Jassi|Topi Tau|Camera Kittu|Samosa Seth|
Kulfi Kiran|Kachori Kaka|Dosa Deepu|Lassi Lovely|Chutney Chandan|Peda Pihu|Biryani Bano|Pakora Pappu|
Rickshaw Raju|Scooter Seema|Tractor Titu|Tempo Tara|Taxi Tanu|Bullet Baldev|Railway Raghu|Auto Asha|
Tabla Tinku|Bansuri Bina|Shehnai Shyam|Sitar Simran|Ghungroo Gauri|Harmonium Hari|Dafli Dolly|Damru Dev|
Chhatri Chachi|Joota Javed|Bindi Babli|Pagdi Pal|Kangan Kavya|Rumal Ramesh|Pajama Pankaj|Jhumka Juhi|
Badal Bhai|Baarish Bela|Toofan Teju|Chand Chitra|Suraj Seth|Indradhanush Indu|Taara Tai|Baraf Bunty|
Khargosh Khushi|Mor Mohan|Hathi Himmat|Tota Tarun|Titli Tina|Billi Bebo|Kabootar Kallu|Machhli Meena|
Torch Trilok|Tala Lalit|Chabi Chaman|Seeti Saira|Balti Bholu|Kainchi Kajal|Kitaab Keshav|Pankha Pari|
Gilli Gagan|Chauka Chotu|Carrom Komal|Cricket Krish|Hockey Hema|Kushti Kishan|Lattu Lakhan|Kabaddi Kiran`),
);
export const movies = split(`
Sholay|Dangal|Lagaan|Swades|Piku|Queen|Barfi|Kahaani|Raazi|Gully Boy|Zindagi Na Milegi Dobara|Dil Chahta Hai|Taare Zameen Par|Chak De India|Rang De Basanti|Jab We Met|Kal Ho Naa Ho|Kuch Kuch Hota Hai|Kabhi Khushi Kabhie Gham|Dilwale Dulhania Le Jayenge|Om Shanti Om|Main Hoon Na|Chennai Express|Happy New Year|Pathaan|Jawan|Dunki|Bajrangi Bhaijaan|Sultan|Ek Tha Tiger|Bharat|Kick|Dhoom|War|Fighter|Ghajini|Andhadhun|Drishyam|Stree|Bhool Bhulaiyaa|Hera Pheri|Welcome|Dhamaal|Golmaal|Munna Bhai MBBS|PK|Three Idiots|Talaash|Sanju|Rockstar|Tamasha|Animal|Brahmastra|Yeh Jawaani Hai Deewani|Wake Up Sid|Dear Zindagi|Kapoor and Sons|Highway|English Vinglish|The Lunchbox|Padmaavat|Bajirao Mastani|Devdas|Jodhaa Akbar|Gadar|Border|Uri|Krrish|Koi Mil Gaya|Robot|Baahubali|RRR|Pushpa|Kantara|KGF|Vikram|Jailer|Master|Leo|Premam|Eega|Sita Ramam|Jai Bhim|
Titanic|Inception|Interstellar|Avatar|The Matrix|Jurassic Park|Jaws|The Godfather|Forrest Gump|The Lion King|Frozen|Up|Coco|Inside Out|Toy Story|Cars|The Incredibles|Finding Nemo|Ratatouille|Moana|Brave|Tangled|The Jungle Book|Ice Age|Kung Fu Panda|Shrek|Madagascar|The Avengers|The Dark Knight|Black Panther|Wonder Woman|Iron Man|The Batman|Star Wars|The Lord of the Rings|The Hobbit|Home Alone|The Mask|The Truman Show|Gladiator|Gravity|The Martian|Dune|Oppenheimer|Barbie|La La Land|Whiplash|The Notebook|Rocky|Top Gun|Mission Impossible|The Hangover|Parasite|The Sound of Music|Back to the Future|The Wizard of Oz|Cast Away|The Great Gatsby|The Social Network`);
export const celebrities = split(`
Shah Rukh Khan|Salman Khan|Aamir Khan|Amitabh Bachchan|Abhishek Bachchan|Akshay Kumar|Hrithik Roshan|Ranbir Kapoor|Ranveer Singh|Shahid Kapoor|Ajay Devgn|Saif Ali Khan|Varun Dhawan|Sidharth Malhotra|Ayushmann Khurrana|Vicky Kaushal|Anil Kapoor|Jackie Shroff|Rajinikanth|Kamal Haasan|Vijay|Allu Arjun|Ram Charan|Prabhas|Dhanush|Mohanlal|Mammootty|Yash|R Madhavan|Irrfan Khan|Pankaj Tripathi|Nawazuddin Siddiqui|Rajkummar Rao|
Deepika Padukone|Alia Bhatt|Priyanka Chopra|Katrina Kaif|Kareena Kapoor|Aishwarya Rai|Madhuri Dixit|Sridevi|Kajol|Rani Mukerji|Anushka Sharma|Vidya Balan|Kriti Sanon|Kiara Advani|Shraddha Kapoor|Rashmika Mandanna|Samantha Ruth Prabhu|Nayanthara|Sai Pallavi|Tabu|Rekha|Hema Malini|Juhi Chawla|Preity Zinta|Shilpa Shetty|Sushmita Sen|
Virat Kohli|Sachin Tendulkar|MS Dhoni|Rohit Sharma|Kapil Dev|Rahul Dravid|Sourav Ganguly|Yuvraj Singh|Jasprit Bumrah|Hardik Pandya|Smriti Mandhana|Mithali Raj|Neeraj Chopra|PV Sindhu|Saina Nehwal|Mary Kom|Sunil Chhetri|Viswanathan Anand|Sania Mirza|Lionel Messi|Cristiano Ronaldo|Neymar|Kylian Mbappe|Roger Federer|Rafael Nadal|Serena Williams|Usain Bolt|Michael Jordan|LeBron James|David Beckham|Lewis Hamilton|Simone Biles|
Arijit Singh|Shreya Ghoshal|Lata Mangeshkar|Asha Bhosle|AR Rahman|Sonu Nigam|Kishore Kumar|Diljit Dosanjh|Badshah|Neha Kakkar|Kapil Sharma|Karan Johar|Farah Khan|Sanjay Leela Bhansali|SS Rajamouli|Zakir Khan|
Taylor Swift|Beyonce|Rihanna|Adele|Ed Sheeran|Justin Bieber|Selena Gomez|Ariana Grande|Billie Eilish|Shakira|Michael Jackson|Elvis Presley|Lady Gaga|Bruno Mars|Dua Lipa|Harry Styles|Eminem|Drake|Snoop Dogg|The Weeknd|
Tom Cruise|Tom Hanks|Brad Pitt|Leonardo DiCaprio|Dwayne Johnson|Will Smith|Jackie Chan|Bruce Lee|Robert Downey Jr|Chris Evans|Chris Hemsworth|Zendaya|Emma Watson|Emma Stone|Jennifer Lawrence|Scarlett Johansson|Margot Robbie|Angelina Jolie|Anne Hathaway|Julia Roberts|Meryl Streep|Morgan Freeman|Keanu Reeves|Ryan Reynolds|Jim Carrey|Rowan Atkinson|Steven Spielberg|Christopher Nolan`);
// Original two-part hero names pair a visual power with a role.
export const heroes =
  "Comet Thunder Glacier Ember Solar Lunar Crystal Shadow Copper Coral Magnet Lightning Velvet Mountain Diamond Rainbow Meteor Bamboo"
    .split(" ")
    .flatMap((power) =>
      "Guardian Knight Ranger Pilot Captain Scout Rider Sentinel"
        .split(" ")
        .map((role) =>
          role === "Captain" ? role + " " + power : power + " " + role,
        ),
    );
