---
title: "The Art of Machine Learning: Approaching the Limits of Representation"
kind: Essay
pair: representation
date: 2026-11-04
summary: "A ghost crab came to a stop. I could see it perfectly well in the video. By the time I had arranged the data in a table, the event had disappeared."
draft: false
---

## 1. The missing pause

In an experiment with ghost crabs, I wanted to know how vibration affected the way they moved.

Watching the footage, I was struck by one particular movement, if you can call it that. A crab would quite suddenly stand still. To put this observation into a lab report I needed a number. I settled on what still strikes me as a perfectly reasonable one, the fraction of the observation period the crab spent motionless.

There was little to distinguish the groups by that measure.

Have a look at two records. I have made up the numbers for this example. Each record lasts twelve seconds, with a single observation per second, moving or still.

The first crab stops every other second. The second walks for three seconds, stands still for six, then walks for three more.

If you asked me which crab stopped longer, I think I would have to ask you to repeat the question.

In all, each spent six seconds at rest. At a stretch, one stopped for a second and the other for six. A word as ordinary as “longer” had room for two quite different sums.

I went on to look at the distribution of pauses in time. What stays with me, though, is that first calculation. Two things I could tell apart by eye had become identical under a measure of my own devising. Had I kept only the table, no algorithm available to me today could tell me how those six seconds went by.

I kept running into that crab as I learned machine learning.

In class I learned to slide a convolution kernel over an image. I learned how attention uses one set of vectors to assign weights to another. Faced with data of my own, I would recall these familiar names and try them in turn. A reasonable way to start. Still, I wondered what the people who first designed these things had been thinking, back when they had no such list to choose from.

## 2. Calling two things the same

I hand you a basket of tomatoes and ask you to pick out the apples that have found their way in. Some tomatoes are green, some red. You would like a model trained on red tomatoes to recognize a green one. So you make several versions of each photograph, varying the colors, and encourage the model to give them similar representations.

Now I take the apples away and ask you to pick a few tomatoes we can eat today.

Same basket, same photographs. You may have to take some trouble to undo the very tolerance you went to such trouble to teach.

In contrastive learning, deciding how to make two versions of an image is a substantial part of the design. In the SimCLR paper, cropping and color transformations, the small chores often filed under preprocessing, take up a surprising amount of space. Pairing two views as a positive example tells the model to find what the views have in common despite their differences.

I like to read this alongside convolution. Suppose a tomato moves from the left of the picture to the right. What exactly do we want to stay the same?

If we are counting tomatoes, the count should hold. If a machine is reaching out to pick one, its hand had better move. A convolution kernel shares its weights across locations. Under ideal conditions, as the input shifts, so does the response. This is translation equivariance. Pooling responses over locations can then yield a judgment less sensitive to position. I am setting aside the complications of stride and boundaries for a moment.

Convolution and contrastive learning sit chapters apart in a textbook. A basket of tomatoes brings them quite close. Color and position can both change. Which changes ought to travel all the way to the answer, in what form, and which can we let go? One design puts a judgment into the wiring of a network. The other puts it into the relations between examples.

I have come to set myself a small exercise before designing a model.

> Find two inputs that your representation makes identical. Would you give them the same answer?

The fraction of time at rest groups together every twelve-second record containing six still observations. There are 924 such records. If I can find two that require different answers, I have disqualified the fraction from doing the job alone. The other 922 can wait.

## 3. Is the information still there?

This exercise leaves me with an awkward question. Why not just keep the video? At best, a neural network can retain the information already in it. What are we spending all that electricity for?

Let X be the phenomenon of interest, Y an observation, and Z the result of processing it. If, given Y, producing Z draws on no further information about X, the data processing inequality gives us

```math
I(X;Z) \leq I(X;Y).
```

The condition matters. Someone looks at a photograph and names a person in it. They have met before, perhaps, or there was a name under an earlier photograph. Leave this history out of the accounts and human cognition acquires rather miraculous powers. A trained network has a history too. We can fix the learned parameters and ask what happens to a fresh observation as it passes through that particular transformation.

Take the crab. I give you twelve digits and ask for the longest pause. As you read, you need to remember two things, the length of the current pause and the longest so far. At the end you report the second number. If I now ask you to recite the original twelve digits, you have grounds for complaint. Had I told you there was a memory test coming, you would have kept a different record.

That second number contains less information, yet the answer is now readily at hand. Somewhere in the successive transformations of an image, classes tangled together in pixel space may become separable by a linear classifier. We could freeze the network and train equally restricted classifiers on the outputs of successive layers. At what point does the answer become easy to read? Failure to read it at a given layer leaves open the possibility that we have been too strict about the tools allowed to the reader.

Whether information is present and whether we can get at it with the means available are worth asking separately. Confuse the two and you might spend months tuning models on a table of fractions. You might also throw away a perfectly good dataset too soon.

I used to be quite taken with the idea that all representation was compression. There are two accounts to keep here. Replacing a trajectory with a fraction certainly costs information. Change from Cartesian to polar coordinates, with suitable conventions for the angle and the origin, and we still have every point. If the task is to separate two concentric circles, we can now simply read off the radius. A change of notation alone can be worth the effort.

## 4. Where a measure comes from

I like taking photographs. Shift a photograph one pixel to the right and subtract the original, pixel by pixel. The edges of buildings light up one by one. If someone showed me the two prints and asked which I preferred, I would suspect a practical joke. But suppose I set up a camera to photograph a bridge at intervals precisely to see whether it has moved. That pixel is worth investigating. I would first want to know whether the camera moved.

In rate–distortion theory, Shannon leaves a difficulty of this kind to a small letter d. For a discrete memoryless source and a specified distortion measure, the minimum asymptotic rate for average distortion at most D takes the form

```math
R(D)=\min_{p(\hat x\mid x):\ \mathbb E[d(X,\hat X)]\le D} I(X;\hat X).
```

We need d before we can speak of a limit. The engineer monitoring the bridge and the curator hanging the prints can keep different accounts. Mathematics allows each to be quite precise.

A relative of that little letter in machine learning is the loss function. Imagine a fine black line on a white ground in a low-resolution picture. Enlarged, it could belong in either of two adjacent cells. Suppose the possibilities are equally likely. Ask a model for a single image and score it by squared pixel error. Its safest answer is to paint both cells gray. Under squared loss the optimal point prediction is the conditional mean.

There was only one black line. The closer we train the model to the optimum of the problem we set it, the more evenly it paints those two gray cells.

We could let it sample one of the two possibilities and get a beautifully crisp black line. If we are measuring the bridge, however, we still need to know what evidence there is for putting the line where it did. Producing a convincing photograph and establishing a displacement from a photograph make very different demands on the evidence.

## 5. What we cannot put into words

An experienced jade carver weighs a piece in the hand, turns it over, holds it up to the light, and forms a judgment. Asked to explain, the carver can tell an apprentice a great deal. The apprentice might write down every word and still not be trusted to buy jade alone tomorrow.

Michael Polanyi observed that we know more than we can tell. I suspect that after some time watching, the apprentice would notice something particularly easy to miss in the notes. The carver turns different pieces through different angles.

Part of experience goes into interpreting what is before our eyes. Another part goes into deciding where to look next. That second part is especially hard to learn from a labeled photograph.

Deep learning opened up a generous way around the first difficulty. Even if we cannot write down the grounds on which we recognize a face, we can recognize many faces and supply many judgments. We can give a model those judgments, specify a family of allowable transformations and a way to score its answers, and let it learn the intermediate representations along the way.

```math
f^* \in \arg\min_{f\in\mathcal F} L(f).
```

The expression is almost offensively short. Yet it moves the work of the designer. Once we might have tried to write the carver's eye into a set of rules. Now we have to decide which pieces to show, under what light, whose judgment to trust, and what routes to allow from picture to judgment. If every piece is photographed once from the front, what the carver sees after a turn of the wrist may never enter the problem at all.

So when I hear that a model has learned the features for itself, I find myself wondering whose features it learned. A medical image bears traces both of the patient's tissues and of the equipment. If one machine is reserved for the most severe cases, recognizing the machine will help predict severity. Give the model a thousand more questions from the same source and it may keep answering correctly.

To find out how it got there, the examiner has to contrive an occasion when the two clues part company.

## 6. If I could run the experiment again

If all I wanted was the longest pause in a record already marked moving or still, I would use my two counters. Training a neural network would leave me with the additional labor of explaining how I knew it had counted correctly.

Let us go back one step. Given unannotated video, I want to know whether the timing of transitions from movement into sustained stillness changes around the onset of vibration. Here is how I would design the analysis, a second attempt on paper.

### Slow the footage down

The vibration starts. The crab shifts a little to the right. So does a grain of sand nearby. Crop the frame tightly around the crab and two explanations become harder to separate. Did the animal move, or did the picture?

I would keep a fixed reference in view, synchronize the stimulus with the recording, and include controls without vibration. I would first see how precisely a person can mark movement onset and offset at the available frame rate and resolution. If two annotators repeatedly disagree over the same few frames, I would keep that disagreement.

I call this choosing the channel. Much of the world the model will have access to is decided while setting up the camera.

### When can we afford to forget position?

I expect a movement on the left to count as the same movement on the right. That is an assumption. But if crabs tend to disappear behind an obstruction near the edge, position helps tell a genuine stop from a half-hidden animal.

I would keep position at first and make a simple baseline from tracked coordinates and velocities. What about clips where the center of the body stays put but the legs keep moving? I would want to know how often this occurs and whether it changes what we mean by stillness. A model that preserves local image detail might then earn its place.

Here I finally find myself thinking of U-Net. Image segmentation calls for recognizing a region and tracing its boundary inch by inch. Deeper in an encoder the field of view grows, and fine detail can be lost. U-Net gives the decoder another route to earlier features at corresponding scales. Some distinctions we might eventually forget are still needed a little longer. This is one way I have come to understand architecture.

The same goes for time. Average the frame features before asking about pauses and, after a considerable detour, we are back at the original table.

### What should the answer look like?

The model could report one number per clip, an estimate of the pause count. Or it could mark a timeline with intervals of motion, stillness and uncertainty, from which we read off the beginning and end of each pause. I prefer the latter. Sooner or later someone will ask how long a pause must last to count as sustained. With the timeline in hand we can change that definition without retraining.

I think of this choice as forming an image. Architecture describes how information travels inside. What do we ask to appear at the other end? A U-Net can draw the outline of a crab or estimate the noise at a particular step in a diffusion model. The name of the network gives little away about the job it was hired to do.

We still need a measure. Mislabel one frame in the middle of a six-second pause as motion and one pause becomes two. Miss a frame at the end and the effect is slight. I would report frame errors and event errors separately, and check the timing of pause onsets. The loss convenient for training can differ from the quantity on which the experimental conclusion rests. Someone has to check the distance between them.

### Save a few embarrassing questions

Start with a handful of clear clips. Can the model even fit the training examples? Then hold out entire animals, keeping neighboring frames out of opposite sides of a train–test split. Examine camera shake, small leg movements and occlusion separately. Give the original coordinate baseline the same exam.

I keep six places in the margin for these decisions. The last, optimization, tends to take the most time and makes it especially easy to forget the other five.

| Decision | Question for this experiment |
| --- | --- |
| Channel | Did we record a reference to distinguish camera motion from animal motion? |
| Inductive bias | Does a movement mean the same thing in a different location? |
| Architecture | How far do leg detail and temporal order survive? |
| Output | A number or a timeline we can inspect again? |
| Measure | Can one frame split a pause in two? |
| Optimization | Can the chosen model and training procedure fit even the clear clips? |

I use these six headings to annotate papers. Sometimes one sentence needs two entries. Altering the colors of a photograph changes the data and takes a position on the significance of color.

To go from a pause to a claim that the crab was startled would take another step. Even the finest timeline records how it moved. To find out why it stopped, I would need another idea.

## 7. With the book closed

For a while I was mystified by how well I could follow every line of a derivation and how often, with the book closed, I could get no further than the first. Looking closely, I noticed that between lines one and two the author had introduced an auxiliary quantity. Once it was there, the equality was obvious. How had the author known to introduce something here?

That step had never made it onto the page.

I found a particularly apt description in DAgger, an algorithm from imitation learning. Watching an expert, you mostly see places the expert visits. Take a few steps on your own and you soon arrive somewhere the expert rarely goes. DAgger lets the learner act, asks the expert to label what to do in the states the learner actually reaches, and adds those experiences to the training set.

This seems to me a good reason to consult a teacher, or even a language model. Bring along the two lines you made a mess of. What made you write the second line that way? Where can you go from here? Which route did the first line already close off? A book that is correct from beginning to end is unlikely to visit this particular patch of ground.

There are many such second lines in the art of model design. A paper prints the architecture with every arrow neatly in place. Given the chance, I would like to erase one and find out which piece of footage, which photograph, which stubbornly inexplicable error persuaded the author to put it back.

## Coda

Play the footage backward. The fraction of time at rest stays the same. So does the length of each pause. Even the longest one is still there.

My hard-won new measure has quite a blind spot of its own.

Now draw a line across the timeline at the onset of vibration. Played forward, the crab stops after the vibration begins. Played backward, the crab starts moving before the vibration ends. If my question concerns its response to vibration, I can hardly accept the two films as equivalent.

I have grown fond of finishing a representation and then wondering how to fool it. Sometimes one more number will do. Sometimes I have to look at the footage again. And sometimes, after a good deal of thought, I realize I should have set the camera a little farther to one side.

## Acknowledgments

My thanks to Prof. Martin Zhang of CMU 02-620 Machine Learning for Scientists for his deep grounding in statistical learning and his clear, accessible teaching; to Prof. Bhiksha Raj of CMU 11-685 Introduction to Deep Learning for generously sharing a panoramic view of deep learning's history, theory and technical detail; and to Prof. Matt Gormley and Prof. Aran Nayebi of CMU 10-623 Generative AI for taking apart and teaching the theory and techniques behind generative AI and its many fast-moving models.

## References

- Shannon, C. E. (1948). A mathematical theory of communication. Bell System Technical Journal, 27, 379–423, 623–656.
- Shannon, C. E. (1959). Coding theorems for a discrete source with a fidelity criterion. IRE National Convention Record, 7(4), 142–163.
- Cover, T. M., & Thomas, J. A. (2006). Elements of Information Theory (2nd ed.). Wiley.
- Polanyi, M. (1966). The Tacit Dimension. Garden City, NY: Doubleday.
- Ronneberger, O., Fischer, P., & Brox, T. (2015). U-Net: Convolutional networks for biomedical image segmentation. MICCAI.
- Chen, T., Kornblith, S., Norouzi, M., & Hinton, G. (2020). A simple framework for contrastive learning of visual representations. ICML.
- Rombach, R., et al. (2022). High-resolution image synthesis with latent diffusion models. CVPR.
- Ross, S., Gordon, G., & Bagnell, D. (2011). A reduction of imitation learning and structured prediction to no-regret online learning. AISTATS.

