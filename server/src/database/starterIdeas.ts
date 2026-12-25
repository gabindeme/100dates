import mongoose from "mongoose";
import { Dates } from "../models/datesModel.js";

/** The ideas offered to a new account, by default category. */
export const STARTER_IDEAS: Record<string, string[]> = {
  Romantique: [
    "Pique-nique au coucher du soleil",
    "Regarder les étoiles",
    "S'écrire une lettre à ouvrir dans un an",
    "Dîner aux chandelles à la maison",
    "Regarder le lever du soleil ensemble",
    "Retourner sur le lieu de notre premier rendez-vous",
    "Danser un slow dans le salon",
    "Créer notre playlist de couple",
    "Faire un album photo de notre histoire",
    "Passer une nuit dans un bel hôtel",
    "Balade en barque",
    "Se promener main dans la main sous la pluie",
    "Faire une séance photo à deux",
    "Organiser une soirée surprise pour l'autre",
    "Lister 50 choses qu'on aime chez l'autre",
    "Dîner dans un restaurant avec vue",
    "Regarder les photos d'enfance de l'autre",
  ],
  Aventure: [
    "Randonnée avec vue",
    "Dormir dans une cabane",
    "Prendre un train vers une ville inconnue",
    "Nuit en camping",
    "Road trip d'un week-end",
    "Faire un tour en montgolfière",
    "Descendre une rivière en canoë",
    "Parcours accrobranche",
    "Résoudre un escape game",
    "Faire du parapente en tandem",
    "Explorer une grotte",
    "Chasse au trésor en géocaching",
    "Tour de grande roue ou de montagnes russes",
    "Se baigner dans un lac ou une cascade",
    "Choisir une destination au hasard sur une carte",
    "Balade à cheval",
    "Passer une journée sur une île",
  ],
  Culture: [
    "Visiter un musée en nocturne",
    "Aller au théâtre",
    "Séance de cinéma en plein air",
    "Aller à un concert",
    "Visiter un château",
    "Assister à un spectacle d'humour",
    "Voir un ballet ou un opéra",
    "Visiter une exposition photo",
    "Lire le même livre et en parler",
    "Suivre une visite guidée de notre propre ville",
    "Atelier poterie",
    "Peindre le portrait de l'autre",
    "Chiner dans une brocante",
    "Aller à un festival",
    "Apprendre dix phrases d'une nouvelle langue",
    "Marathon d'une saga de films",
    "Visiter un aquarium ou un planétarium",
  ],
  Gastronomie: [
    "Cuisiner un plat d'un pays jamais visité",
    "Dégustation de fromages",
    "Brunch maison au lit",
    "Préparer des sushis maison",
    "Faire un cours de cuisine à deux",
    "Faire ses propres pizzas",
    "Goûter un restaurant les yeux bandés",
    "Faire un marché et cuisiner ce qu'on y trouve",
    "Préparer un gâteau à quatre mains",
    "Soirée raclette ou fondue",
    "Faire des crêpes",
    "Trouver la meilleure glace de la ville",
    "Une entrée, un plat, un dessert dans trois restaurants",
    "Atelier chocolat",
    "Cueillir des fruits et en faire une confiture",
    "Tester un food truck",
    "Recréer le menu de notre premier restaurant",
  ],
  Sport: [
    "Essayer l'escalade",
    "Balade à vélo",
    "Patinoire",
    "Partie de bowling",
    "Tournoi de mini-golf",
    "Séance de yoga à deux",
    "Cours de danse",
    "Match de badminton ou de tennis",
    "Journée au ski ou en luge",
    "Essayer le paddle ou le surf",
    "Courir une course ensemble",
    "Assister à un match dans un stade",
    "Partie de ping-pong",
    "Faire du roller",
    "Session de trampoline",
    "Tour en karting",
  ],
  Détente: [
    "Journée au spa",
    "Soirée jeux de société",
    "Journée sans téléphone",
    "Se faire un massage",
    "Soirée pyjama et séries",
    "Construire une cabane de coussins",
    "Faire un puzzle de 1000 pièces",
    "Après-midi lecture dans un parc",
    "Prendre un bain aux bougies",
    "Soirée jeux vidéo",
    "Sieste dans un hamac",
    "Journée à la plage",
    "Préparer notre liste de rêves à réaliser",
    "Soirée karaoké à la maison",
    "Planter quelque chose et le voir pousser",
    "Se promener dans un jardin botanique",
  ],
};

/**
 * Gives a user the starter ideas as ordinary dates, that they can then edit and delete.
 * Skips those that they or their partner already have.
 * @returns the number of ideas added.
 */
export const addStarterIdeas = async (userId: mongoose.Types.ObjectId, memberIds = [userId]): Promise<number> => {
  const existingTitles = new Set(await Dates.distinct("title", { userId: { $in: memberIds } }));
  const ideas = Object.entries(STARTER_IDEAS)
    .flatMap(([category, titles]) => titles.map((title) => ({ userId, category, title })))
    .filter(({ title }) => !existingTitles.has(title));
  await Dates.insertMany(ideas);
  return ideas.length;
};
