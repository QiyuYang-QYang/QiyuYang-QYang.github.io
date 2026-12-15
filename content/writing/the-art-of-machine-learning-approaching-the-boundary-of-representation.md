---
title: "Machine Learning: Approaching the Boundary of Representation"
kind: Essay
pair: representation
date: 2026-11-04
summary: "We can only know what we can sense, and what we sense can only be kept in compressed form. Follow this thread from the human senses all the way to deep learning, and the dazzling vocabulary — data, inductive bias, architecture, model structure, loss function — turns out to be a set of answers to one old question: with limited perception and limited representation, how do we see as much of the world as we can?"
draft: false
---

## A note before starting

Anyone learning machine learning, deep learning and generative AI is likely to run into the same question again and again: why is a model designed the way it is? Textbooks make clear how a convolution is computed, how attention assigns its weights, how a diffusion model adds and removes noise, yet we may still not know why any of it is done that way. The why matters because knowing the reason is what gives us the capacity to design. Faced with a new or specific problem that calls for a neural network, on what grounds do we choose convolution or attention, mean squared error or KL divergence? To go further in machine learning is to think about the principles of design, and to acquire, until it comes naturally, a particular way of thinking: how to turn an understanding of a problem into the design of a model that can answer it. This involves a series of decisions, from the choice of how to model the problem down to the choice of hyperparameters. These decisions have reasons behind them, but no unique answer, and in that sense they are close to an art.

How, then, does one go deeper into this art? I think perception and cognition are a starting point worth trying, because machine learning is at bottom closely tied to how we humans perceive and know. Fitting data is what it does technically; the purpose of the fitting is to build a representation of the world: to extract, from limited data, the structure that is useful for a task and keep it in a set of parameters. People were doing this long before machine learning existed. We take in information through the senses and keep it through memory and language; every step loses something, and every step involves a choice: what to keep, what to drop, what counts as keeping it well. Data, inductive bias, architecture, model structure and loss function can be seen as concrete forms that this same kind of choice takes in machine learning.

The essay therefore begins with what limits human perception, cognition and description, and how representations can be compared under those limits. The second half returns to machine learning, maps the earlier discussion onto the parts of model design one by one, and works through latent diffusion models and language models as complete examples. Finally it returns from machine learning to people, and asks what all this suggests about how we learn, as one way into this "art".

Three words will recur throughout: a *setting* is the guess made before seeing, the assumptions made about a problem before touching any data; a *framework* is the guess given concrete form, the structure into which those assumptions are built; an *image* is what is finally presented by the representation, what we can actually see.

## 1. Opening: fragmentation and the difficulty of putting things together, a common by-product of how we are taught

Machine learning textbooks are usually organized along the path the technology took: linear models first, then multilayer neural networks, then convolutional networks, recurrent networks and attention, and finally the various generative models. For a beginner this is reasonable; each step builds on the one before and the difficulty rises gradually. But it places each concept where it appeared along the technical path, not next to the problem it solves. Convolutional networks and contrastive learning usually sit several chapters apart in a textbook, one filed under architecture and the other under training methods, and they are rarely discussed together, yet both answer the same question: which differences do not matter for the task and should be ignored. The more concepts one learns, the more of this misplacement accumulates, the longer it lasts, and the harder it is to notice.

The cost of learning this way is clearest when a genuinely new problem comes along. For a problem that has been studied thoroughly, following an existing model is usually enough; but given a new kind of data, knowledge learned along the technical path offers little guidance on which parts of an existing design still apply and which need to change. Reading papers is the same. To see what problem a new technique actually solves, and whether its significance is local or carries over elsewhere, one needs to know which position it occupies in the overall design.

The reasons for design choices do exist; they are just rarely written into the definitions in textbooks. Why a model uses this architecture or that loss function is usually explained in the motivation section of the paper that proposed it, and no learner can read every relevant paper: human energy and attention are limited (yes, attention is all you need). Then there is a class of design choices, such as learning rate, initialization and normalization, that textbooks tend to introduce alongside hyperparameters, and that in practice really are settled by repeated trial; add the fact that neural networks are hard to interpret, and these choices are easily taken for pure empiricism, what Chinese practitioners call "alchemy" (炼丹, refining an elixir). In 2017, in his Test of Time Award talk at NeurIPS, Rahimi compared the machine learning of the time directly to alchemy: many methods work, but no one can say why.

Beginners have long suffered from this. Is there a way to put things together that does not depend on the technical path? If what machine learning does is build representations of the world, such an organization can start from how people build representations: through what we obtain information about the world, and at which steps that information is lost.

## 2. Origin: cognition rests on limited and lossy perception and description

Perception and description are the two basic acts by which we take the outside world in.

Anyone with working senses can pick up a cup and describe its size, weight, temperature and color; we can also describe where it sits relative to the table, how many times it has been used in the past year, even which afternoon it is tied to in someone's memory. Each time the scope widens a little, a new batch of descriptions becomes available, and these descriptions are not independent of one another: temperature changes the dimensions of the material, and color depends on the lighting. The properties an object can be described by have, in fact, no end.

These properties also tend to vary continuously in time and space, while our understanding is accustomed to handling discrete things. The French philosopher Bergson observed that the intellect grasps movement by cutting a continuous process into a series of static states and then stringing those states together and taking them for the movement itself; he called this the "cinematographical mechanism" of thought. The structure we use to describe a phenomenon is not necessarily the structure of the phenomenon itself.

To know an object we must first get information from it, and information always reaches us through some physical process: light reflected off the object enters the eye, sound waves push the eardrum, odor molecules land on olfactory receptors. If a property cannot affect these processes directly or indirectly, we have no basis for knowing it. Even when it does, the information is subject to noise, attenuation and limited bandwidth on the way, and what reaches the receiver is often only part of what left the source. Acquiring and processing information also costs energy, and no organism can spend unlimited resources on perception. The human brain is about two percent of body weight but consumes roughly a fifth of the body's energy at rest. Each sense is also sensitive to only a few kinds of signal, which has to do with energy limits and also with the nature of the receptors, physiology and evolutionary history.

Von Uexküll used the word *Umwelt* for this limitation. A tick acts almost entirely on three signals: the smell of butyric acid given off by mammalian skin, a body temperature close to 37 °C, and the touch of hair. Measured against the range of human perception, the information a tick can obtain is very limited; for the tick, those three signals are enough to find a host and reproduce. The human situation is not fundamentally different, only wider. The human eye responds only to electromagnetic waves between roughly 380 and 750 nanometers; ultraviolet and infrared fall on us just the same but are not part of vision. The human ear hears frequencies from about 20 hertz to 20 kilohertz; the ultrasound bats use to locate prey and the infrasound elephants use to communicate both lie outside that range. Zhuangzi wrote that the morning mushroom knows nothing of dusk and dawn, and the summer cicada knows nothing of spring and autumn: the range of cognition is first set by the range of perception.

Since perception captures only part of the information in the world, and cognition is further processing of perception, can cognition make up for what was lost at the stage of perception? The data processing inequality in information theory answers this. Let the world be X, perception Y and cognition Z. If Z is derived only from Y, the three form a Markov chain X → Y → Z, and then

```math
I(X;Z) \leq I(X;Y)
```

Cognition contains no more information about the world than perception already did. Processing can make information more useful, but cannot create it out of nothing. The conclusion has a premise: in cognition, people also draw on memory and prior knowledge, and that knowledge came from past observations, so it amounts to another path to X and has to be counted. But however many paths there are, processing itself does not add information about X.

The data processing inequality, however, is about how much information there is, not about how easy it is to use. Processing does not add information about X, but it can change the form of that information so that part of it becomes easier to use. When an image passes through a trained network, there is no more information about its content than before, but the features related to its class become easier to separate, and a linear classifier can then draw distinctions it could not draw before. Whether information is present (availability) and whether it is easy to use (accessibility) are two different questions. Much of what deep learning offers comes from the second.

Processed information must finally be kept on some medium: connections between neurons, words on paper, a photograph, a recording. Different media keep different things. A photograph keeps the distribution of light at one instant but loses time; writing can record every step of an argument but can hardly record a smell.

Since loss is hard to avoid, the question is no longer whether loss can be avoided, but what kind of loss is acceptable, and whether, under equally lossy conditions, one representation can be judged better than another.

## 3. Continuing: the bias of compression and how the fidelity of a representation is judged

Our subject is machine learning: how to reflect the language, music and images of this world in the cold numbers a machine can understand. That already limits our options, just as we cannot ask people to understand the circular language of the aliens in *Arrival*; the limits of physiology do not allow it. So what representations can be built from data structures such as vectors and graphs? Can these representations also have the properties of the things they are meant to represent? For instance, can we use or invent a data structure and build a representation that satisfies properties like these:

Can it capture the opposition and unity of "love" and "hate", in their describable properties, to the same degree that language does?  
Can it capture what blue and purple feel like as real vision delivers them to the senses?  
Can it capture the difference in what the tears mean when a person weeps for joy and when a person sobs in grief?

Nothing describes love and hate better than language, nothing stands for blue and purple better than color itself, and nothing conveys the feeling behind tears better than seeing the scene. Unfortunately, machines do not understand language, color or emotion: they have no language shaped by millions of years of evolution, no nervous system, and no knowledge of feeling. But we do not need to know whether a machine understands, just as we cannot feel what goes on in someone else's head. When a machine can speak, and can handle the complexity of color and emotion, the "intelligent behavior" it shows means this: we chose some data structure for the machine and built some representation, and within that representation the machine developed in a targeted way, to the point of showing reasoning abilities about language, images and emotion like those humans developed over the course of evolution.

From endless properties, to limited perception, to the information left on a data structure, building a representation often involves lossy compression, which reduces the information retained. A second of fear may take a hundred words to describe and still not bring back the terror of the moment. A word can be encoded as a vector of tens, hundreds or even thousands of dimensions; the vector takes far more space than the word itself, but what it compresses is every context in which the word has appeared in the corpus, and only part of the statistical regularity survives. Humans trying to reconstruct reality and machines trying to reason in language face, at bottom, the same problem: how to keep and process as much information as possible with the data structures available.

People can reflect reality through words, through notes, through color. For a machine you can, if you like, use vectors, and go further by transforming the space so that the vectors live somewhere other than Euclidean space. You need not even use vectors; a graph can serve as the medium. Different media and different processing lead to different ways of keeping information, and how much do they lose? That determines the direction and quality of the compression, and determines how distorted the representation is and how far it reflects the properties of reality.

Since compression can go in many directions, it matters a great deal to evaluate how each direction affects the cognition a machine builds. Comparing compressions bears on how much information we are able to keep, but how should that be measured? Can information theory help? It might give us a chance at a fair evaluation!

We need to talk about Shannon's rate-distortion function. Given an information source X and a function d that measures distortion, it gives a lower bound on the information needed for compression, provided the average distortion does not exceed D.

```math
R(D) = \min_{p\left( \widehat{x} \mid x \right):\,\mathbb{E}\left\lbrack d\left( X,\widehat{X} \right) \right\rbrack \leq D}I\left( X;\widehat{X} \right)
```

Because d appears as a constraint, before we can speak of the limit of compression we must first decide what we use to measure distortion. With this lower bound, any actual compression can be compared against it: how far the information it uses is from the theoretical limit. Given two compression methods, we can also compare which is more economical at the same level of distortion.

But there is no unique choice of d, because a function that measures distortion can be built in many ways. When comparing two images, for example, we can compute numerical differences pixel by pixel, compare the statistical distributions of color and texture, or ask a person whether the two look alike. Under these three standards, the same set of compression results may be ranked in completely different orders: an image shifted by a single pixel differs a great deal pixel by pixel, yet looks almost unchanged to the human eye.

How good a compression is depends on the function d, and that function can be constructed in many ways. Evaluation needs a ruler, but the ruler has to be chosen; evaluation can be fair, but the ruler is not unique.

Even once the ruler is chosen, the comparison of compressions may still be incomplete. If one compression is more economical and another more faithful, these two measures alone cannot rank them; there is only a partial order between them. To get a complete order we must choose once more: how much effort are we willing to spend, for the sake of fidelity, on constructing or expanding the capacity of the data structure?

All of this can be written in one form. A representation can be seen as a mapping from the world (or from our perception of it) to some carrier space; to allow for uncertainty, the mapping is a conditional distribution p(z | x). The ruler is a functional defined on mappings: it takes a mapping and returns a score for how good it is. Building a representation means searching, within a family F of mappings chosen in advance, for the one the ruler L scores best:

```math
f^{*} = \arg\min_{f \in F}L(f)
```

Two things in this expression are chosen in advance: the range of mappings F and the standard of evaluation L. Most of the design in machine learning consists of choices made at these two places.

This expression, however, assumes that a representation can be written as an explicit mapping and that the standard of evaluation can be written out explicitly. A good part of human understanding still cannot be written in such a form.

## 4. Joining: seeing through a fertile fog, where more can be sensed than described

Some problems already have mature means of description. The weight of an object, the orbit of a planet, the proportions of substances in a chemical reaction can all be written as numbers, symbols and equations, which anyone with the relevant training can read and check. Other problems are different. We can recognize an acquaintance in a crowd at a glance, yet cannot say which features let us do it; a melody makes us sad, but whether the interval, the rhythm or the harmony is responsible, the listener usually cannot say. The difficulty is not in the judgment itself, which has already been made and is usually right; it is in stating what the judgment rests on. Polanyi summed this up: we know more than we can tell.

To explain this gap we need to distinguish two kinds of representation. One lives inside cognition, what remains of perception after processing; the other is an external description built with language, symbols and images, which can be written down, passed on and computed with. A description is an internal representation composed on some external medium: text is composed of words, equations of symbols. Transcribing an internal representation into a description is another lossy step. There is therefore a gap between our capacity to perceive and our capacity to describe, and the gap runs in two directions. On one side, mathematics and reasoning let us describe things we cannot perceive directly, such as four-dimensional space or a planet no telescope has yet seen. On the other, a good part of what we actually sense, and can even make judgments from, cannot be described explicitly.

The development of language, symbols, mathematics and science has largely been a matter of narrowing the distance between what can be perceived and what can be described, bringing more of what is sensed into the range of what can be said, passed on and computed. Tools of knowledge accordingly fall into two kinds. One kind extends the range of perception: microscopes, telescopes and spectrometers give us information we could not get before. The other extends the capacity to describe: coordinates, calculus and probability let us build representations for phenomena that were hard to describe. The two kinds of tool pull each other forward.

In experienced people this gap is plain to see. A skilled jade carver can tell the quality of a stone by touch but cannot write down a complete rule for it; this is what Chinese calls something that "can be grasped but not put into words". A doctor glances at a CT scan and sees what matters about the lesion, yet finds it hard to state the grounds fully and concisely when teaching students. They do not lack the representation. It really exists in their cognition and reliably guides their judgment; it has simply not been transcribed into a description that can be handed to someone else.

Let us reflect for a moment. What separates the jade carver from the apprentice, the doctor from the student? The amount of experience, years of trial, error and summing up. A representation, then, is not an end point. We have to keep iterating on and improving our own compression, so as to keep information, build representations that faithfully reflect reality, and guide the work in front of us. So why do we care so much about cognition and representation? Because a representation is the only thing we can check and pass on: the judgment in the carver's hands cannot be given to the apprentice, but a written rule can; and if we want a machine to judge like an expert, the most direct way is also to get the expert's understanding put into words first. Yet this concern may be a trap. For people, representation was never the goal; the goal is what matters, and representation is something we are forced to build in order to reach it. For a long time we searched eagerly for ways to build representations, trying to fit machines to the core of human expertise, and may have mistaken the means for the end. Deep learning took another road, and that is where we start next.

## 5. Turning: read it a hundred times and the meaning appears, as the task forces out representation and understanding

Traditional machine learning methods mostly rely on features given by people in advance, and mainly handle the first kind of problem, the kind that can be described. Solving a task this way usually begins with a person deciding which features describe the object: area, location and age when predicting house prices; edges and corners when recognizing images. The model then learns the relationship between these features and the target. Symbolic AI went further, requiring people to write knowledge directly as rules and logic for the machine to reason from. In these methods, human understanding of a problem enters the model in the form of features and rules, and the ceiling of the model depends largely on how well people can describe the problem. PCA and kernel methods also learn representations, but in a strongly restricted form: PCA can only find linear subspaces, and the representation of a kernel method is set by the kernel a person chooses.

For the second kind of problem, the limits of this route are obvious. Methods built on hand-crafted features can do face recognition, but they are limited by the features people can design. People cannot say how they recognize a face, so naturally they cannot write a complete set of features for recognizing one. What sets deep learning apart is that the representation itself becomes the thing that is learned. In image classification, we do not have to specify in advance which features a cat should have in an image; we provide a sufficiently flexible family of mappings and a standard of evaluation, and let the model learn, from many labeled images, a representation that is useful for classification.

Human design does not disappear; it moves. It moves from describing features to choosing data, constructing the range of mappings and setting the standard of evaluation. Learned representations are not free of limits either; the limits are simply a different set: whether the data contains the relevant structure, and whether the chosen mappings and standard can learn it. Within these limits, a model can make use of structure that people can sense but not state, even if the learned representation remains hard for people to interpret. What the representation approaches is no longer what people can say, but what the data contains.

Two theoretical results support this route. The first is the universal approximation theorem: under certain conditions, a sufficiently wide neural network can approximate a large class of continuous functions on a compact (closed and bounded) set to arbitrary precision. This shows that the family of mappings formed by neural networks is in principle large enough; the kind of judgment people can sense but not state may well lie within it. The second is the manifold hypothesis: high-dimensional natural data such as images and sound are not spread evenly over the whole space but concentrate near structures of much lower dimension. A 256×256 color image has nearly two hundred thousand dimensions; a point picked at random in this space is almost always noise, and real photographs occupy a tiny part of it. If the hypothesis holds, there is no need to describe the data along every dimension of the original space; finding that low-dimensional structure is enough.

Universal approximation, however, only says that this family of mappings can hold the function we need. It does not say that the function can be found with finite data and computation, still less that the function found will generalize to unseen data. These last two problems are exactly what most of the design in machine learning deals with. The designs are spread across the components, data, network structure, training objective and so on, and each component handles one concrete problem in building a representation.

## 6. Laying out: six positions in the design of a deep learning model

Back to the question at the start: why can we use a model yet not say why it is designed as it is? My answer is that what we learn along the technical path is what fills each position, while designing a model requires knowing what each position does. The earlier discussion of perception, description and compression offers one way to divide up these positions.

The three layers named at the beginning each have a counterpart in deep learning. The setting is the inductive bias, the assumptions made about a problem before seeing the data. The framework is the network architecture, which determines the structure in which information is organized and passed along. The image is the model structure, which determines how the representation produces the results we finally see. Beyond these three layers, three more positions run through the whole: data determines which part of the world the model can reach, the equivalent of the channel of perception; the loss function determines what counts as a likeness, the ruler from Section 3; and optimization determines whether the best mapping within the chosen family can actually be found, the process of solving.

| Position | Counterpart in deep learning | Question it answers |
|---|---|---|
| Channel | Data | Which part of the world the model can reach |
| Setting | Inductive bias | Before seeing the data, what is assumed to matter more |
| Framework | Network architecture | In what structure information is compressed, passed and combined |
| Image | Model structure | How the representation produces visible results |
| Ruler | Loss function and objective | What counts as a likeness, what counts as good |
| Solving | Optimization methods and training strategy | How to find the mapping the ruler scores best |

This division makes it easier to locate what a technique is mainly dealing with, but the positions are not independent. Data augmentation both enlarges the data and writes in assumptions; inductive bias can be placed in the architecture or in the training objective; normalization is a layer in the architecture, but its effect shows up mainly in optimization; the loss function of a diffusion model follows largely from its model structure, yet the specific parameterization and the weights at different noise levels still have to be chosen. And some phenomena are hard, for now, to explain from any single position, such as why networks with far more parameters than samples can still generalize.

### 6.1 Data sets the range the model can reach

Training data sets the range of what a model can reach. A diagnostic model trained on images from one hospital covers only that hospital's equipment, imaging parameters and patient population. Used in another hospital, its performance often drops noticeably; this is the familiar out-of-distribution problem. Part of the reason is that the new hospital's data contains cases never covered in training, a direct instance in a model of "what cannot be sensed cannot be known". The other part is subtler: what the model relies on may not be features of the disease itself, but cues that hold only in the original hospital, such as a mark a particular machine leaves in the corner of the image, or imaging differences arising because severely ill patients tend to be scanned in a particular room. In the original hospital these cues are strongly correlated with the diagnosis; in another hospital the correlation disappears.

Since data sets the range, there are two ways to extend it. One is to add sources of information: with signals from infrared, spectral or gas sensors, a model can use information the human senses cannot obtain directly. The other is to use more of the information already in the data. A doctor usually uses a fundus photograph only to diagnose eye disease, while a deep learning model can predict from the same photograph age, sex and risk factors for cardiovascular disease. That information was in the photograph all along; people just did not use it.

### 6.2 Inductive bias determines what a model learns first from the data

The no free lunch theorem in machine learning states that if all possible target functions are treated equally, every learning algorithm performs, on average outside the training set, no better than random guessing. An algorithm does better on some class of problems because it makes some assumption about them, and that assumption happens to match the nature of the problems. Such an assumption is called an inductive bias. Without bias there is no learning.

Common network structures all have such assumptions written into them. A convolutional network slides local kernels across the whole image and shares the same parameters at every position. This amounts to assuming that neighboring pixels are more closely related than distant ones, and that the same local pattern should be treated the same way wherever it appears in the image: a cat moved to the left of the frame is still that cat. The design has a history. Hubel and Wiesel found in the visual cortex of the cat that a single neuron responds only to edges of a particular orientation within a small patch of the visual field, while cells at higher levels are less sensitive to changes in position. Kunihiko Fukushima drew on this to propose the neocognitron, which recognizes shifted patterns through layer-by-layer local feature extraction and pooling; it is the forerunner of the convolutional network. A recurrent network updates the same state step by step along a sequence, using the same parameters at every step, which amounts to assuming that the sequence has an order and that the rule governing each step's change is the same.

Assumptions need not be written into the network structure. Contrastive learning treats two versions of the same image, produced by transformations such as cropping and color shifts, as a positive pair and requires their representations to be close. This amounts to declaring which differences should be ignored: if color shifts are among the allowed transformations, training will push the learned representation to be insensitive to color. That helps with recognizing object categories, but if the downstream task happens to be telling ripe fruit from unripe, the assumption becomes an obstacle.

So an inductive bias is neither good nor bad in itself; it either fits the problem or it does not. Designing a new model is largely a matter of choosing a new set of assumptions: what we already know about this problem; whether that knowledge belongs in how the data is processed, in the structure of the network or in the training objective; and, when the problem changes, which assumptions will fail first.

### 6.3 Architecture determines the structure in which information is extracted, organized and compressed

In a neural network, the architecture is the carrier of the representation: in what structure information is compressed, between which parts it passes, and how it is combined are all set by the architecture.

U-Net is a good example. An encoder first lowers the resolution layer by layer, compressing the input into increasingly abstract features; a decoder then restores the resolution layer by layer. The design was first used for medical image segmentation, and segmentation makes two demands: knowing which tissue is in the image, which needs global, abstract information, and knowing exactly on which pixel a boundary falls, which needs local, detailed information. What the encoder gradually discards as it compresses is precisely the second kind. If the decoder could start only from the encoder's deepest layer, that layer would have to carry both kinds of information, and by the data processing inequality, detail already lost at depth cannot be recovered later. U-Net's answer is the skip connection, which passes the features of each encoder layer directly to the corresponding decoder layer.

The Transformer deals with a different problem. Convolutional networks assume that neighboring positions are more related, but in many tasks the important relationships are not between neighbors: a pronoun in a sentence may refer to a noun much earlier, and two objects in an image may be related across the whole frame. The attention mechanism computes, from the content of the input, a weight between each position and every other position, and information is gathered across positions according to these weights. The connections between positions are then no longer fixed in advance by distance but decided by the content of the input. What it relaxes is exactly the convolutional assumption that neighbors are more related. Positional encodings and attention masks still place constraints on those connections, of course.

Architecture and model structure, discussed next, are two positions that can be considered separately. Architecture concerns how information is organized inside the network; model structure concerns what the whole problem is modeled as. The same modeling approach can be implemented with different architectures: the denoising network of a diffusion model can be a U-Net or a Transformer. The two also constrain each other; an autoregressive language model, for instance, requires that each position in the architecture use only the information before it.

### 6.4 Model structure determines how a representation produces visible results

For a generative model, a representation must not only summarize the data but also be able to generate it again. Model structure specifies how the image is formed, the path from representation to generated result. Different generative models make different assumptions about how the data came about, and these lead to different learning tasks.

The variational autoencoder assumes the data is generated from a set of latent variables. An encoder compresses the data into a distribution over latent variables, a decoder reconstructs the data from them, and the training objective is the evidence lower bound:

```math
\log p(x) \geq \mathbb{E}_{q(z \mid x)}\left\lbrack \log p(x \mid z) \right\rbrack - D_{KL}\left( q(z \mid x) \parallel p(z) \right)
```

The first term measures whether the data reconstructed from the latent variables resembles the original; the second measures how far the encoded distribution departs from the prior, and is related to how much information about the data the latent variables retain. The trade-off between the two terms is exactly the economy and likeness of Section 3. β-VAE puts an adjustable weight in front of the second term, so that how strongly the representation is compressed becomes a quantity that can be chosen explicitly.

Diffusion models make a different assumption. Add noise to the data step by step, and after enough steps the distribution of the noisy data approaches a Gaussian; so if we learn to reverse each step, we can start from noise and generate data step by step. The noising process is known, so during training we can freely construct samples at any noise level and have the model estimate, at each level, the noise that was added. At generation time we start from pure noise and repeatedly remove the noise the model estimates, gradually arriving at an image.

Flow matching takes yet another approach to generative modeling. It sets up a time-dependent probability path between a simple distribution and the data distribution, and the model learns the velocity field along this path: given a moment in time and the sample's current position, it predicts in which direction and how fast the sample should move. At generation time we take a sample from the simple distribution and solve an ordinary differential equation along the learned velocity field, and the sample is transported continuously into the data distribution.

Faced with a new kind of data, then, besides choosing an architecture we also have to consider which assumption about the generative process better fits the nature of that data.

### 6.5 The loss function determines what kind of result counts as good

The loss function is the ruler from Section 3. Choosing a loss function is choosing what kind of result counts as good.

The consequences of choosing the wrong ruler are easy to see in tasks such as image super-resolution. A low-resolution image has lost a great deal of detail, and many high-resolution images could correspond to it, each of them plausible. If we train a deterministic model and measure it with mean squared error, its optimal output is the conditional mean of all possible results; with mean absolute error, it is the pixel-wise conditional median. Neither statistic need correspond to any real sharp image. The conditional mean averages the possible results together, the details cancel out, and the result looks blurry; the pixel-wise median takes a value at each pixel separately, and the image assembled from them may likewise belong to no plausible result. Blurry output here is not necessarily a sign of insufficient training; it may be that the ruler's optimum is itself blurry.

If what we care about is the distribution rather than individual samples, we need a ruler that compares distributions, and KL divergence is the most commonly used. It is asymmetric, and when the model family cannot fit the data distribution exactly, the two directions give results of different character. When the model distribution is measured against the data distribution, assigning near-zero probability where data exists is very costly, so the optimal model tends to cover every part of the data, even at the price of putting probability where there is none. In the other direction, putting probability where there is no data is penalized, so the optimal model tends to concentrate on a single mode of the data and miss the others. Even after deciding to compare distributions, we still have to choose the direction.

### 6.6 Optimization determines whether the best mapping in the chosen family can be found

Once the range of mappings and the standard of evaluation are chosen, one separate question remains: how to actually find, within that range, a mapping that scores well. Learning rates, initialization, normalization and the various training strategies all deal with this question. The learning rate decides how far each step moves along the gradient: too large and it oscillates around the optimum, too small and it never gets there. Initialization decides where to start: a poor initialization makes signals grow or shrink layer after layer in a deep network, so that training is in trouble before it begins. Normalization keeps the scale of each layer's inputs within a suitable range and makes optimization more stable.

Seeing them as part of the solving problem helps in understanding what each one does, but it does not entirely dispel the impression of alchemy. Our understanding of how deep networks train really is limited, and many choices have no clear theoretical answer and can only be settled by experiment.

### 6.7 Example: latent diffusion models

Latent diffusion models are the basis of Stable Diffusion.

Their data is hundreds of millions of images and the text describing them. What the model can generate stays broadly within the range these image–text pairs cover, though it can combine elements already present in the data into new pictures. Its central setting is that language can describe part of the content of an image, so the representation of text can serve as a condition for generating images. And precisely because text describes only part, one prompt can correspond to many different images, which is where the diversity of the results comes from.

Its most distinctive design is that diffusion does not run in pixel space. A 512×512 color image has nearly eight hundred thousand dimensions; denoising in pixel space for dozens or hundreds of steps is expensive, and most pixel-level detail has little to do with what the image depicts. A latent diffusion model therefore first trains an autoencoder that compresses images into a latent space of much lower resolution, runs diffusion in that latent space, and finally has the decoder turn the generated latents back into an image. The autoencoder is responsible for keeping perceptually important detail; the diffusion model only has to handle the semantics and composition of the picture in the compressed space.

In terms of architecture, the denoising network is a U-Net, and cross-attention injects the representation of text into each of its layers, making language a condition of the image. The standard of evaluation has two parts: the diffusion model is trained with the mean squared error of its noise prediction; the autoencoder adds perceptual and adversarial losses to the reconstruction error, to avoid the blur that pure pixel-wise comparison brings.

The model's results come from choices at several positions working together: the way of compressing, the generative process, the way conditions are introduced and the standard of evaluation each solve part of the problem. To design a similar model for another kind of data, such as 3D structures or audio, one can check, item by item, whether the assumptions behind these choices still hold for the new data.

### 6.8 Example: language models

A language model trained only on text does not encounter direct observations of the physical world but people's descriptions of it. This text has already passed through three stages, human perception, cognition and description; it is the describable part of human understanding. The channel of a language model lies within the range of human descriptive ability.

This does not mean a language model can only repeat what has already been written. Many relationships that were never stated explicitly can be inferred from a large body of text, just as someone who has read enough books can answer questions the books never answered directly. But however much is inferred, the material of the inference comes from what was written down. What was never written, or cannot be written, such as what a particular smell feels like or the judgment in a craftsman's hands, is not in its channel.

An autoregressive language model factorizes the joint probability of a piece of text into conditional probabilities, token by token:

```math
p\left( x_{1},\ldots,x_{T} \right) = \prod_{t=1}^{T}p\left( x_{t} \mid x_{< t} \right)
```

The factorization is exact mathematically; any distribution can be written this way. The real setting lies in choosing the left-to-right order and making next-token prediction the whole of the learning task. At the same time, letting context determine the representation of a word corresponds to the distributional hypothesis in linguistics: the meaning of a word is determined by the words around it.

Predicting the next token is a formally very simple objective, but what determines the next token is not simple. What a sentence says next depends on grammar, on facts stated earlier, on where the argument has got to, and on what the author is trying to achieve. To predict well, a model has to distinguish internally the differences that change what comes next, and reasoning, intention and knowledge are among them. Since knowledge, reasoning and intention all affect how text is produced, learning the process that produces text may also involve modeling these factors and the relations among them. Still, accurate prediction of text does not show that the model's internal representation shares the structure of human cognition; different internal structures can give similar predictions, and that is a question for interpretability research.

The objective also has its limit. Even if the model learned the true conditional distribution perfectly, the next token would still be uncertain: after the same preceding text, people really might write different things. This uncertainty, the conditional entropy of the next token given the preceding text, is a lower bound on the expected cross-entropy loss that no model, however large, can get below. It is the limit of compression on this channel. Observations beyond text can reduce part of the uncertainty, but the randomness of writing itself remains.

This limitation of language models connects to the human perception discussed in Section 2: observations beyond text are exactly the part that people obtained through the senses but did not manage to write down.

## 7. Closing: what machine learning suggests about how people learn

So far we have borrowed human cognition to understand machine learning; the borrowing can also run the other way. Neuroscience has a good deal of related work. In 1961 Barlow proposed the efficient coding hypothesis, that sensory systems encode signals so as to reduce redundancy, passing as much information as possible with as little neural activity as possible; this amounts to saying that biological perception is itself doing compression. In 1999 Rao and Ballard proposed a predictive coding model of the visual cortex: neurons at higher levels continually predict the activity at lower levels, and only the error between prediction and reality is passed upward and used to correct the higher-level representation. This is structurally very close to machine learning methods built on prediction.

These similarities do not show that brains and neural networks work by the same mechanisms. What they show is that both build representations with limited information and limited resources, and face the same kind of problem.

Since the problem is the same, some conclusions from machine learning can also be used to look at how people learn. As Section 6 put it, what we learn along the technical path is what fills each position; understanding what each position does amounts to building, for knowledge itself, a representation that generalizes to new problems. Human cognition carries inductive biases too: we always understand new phenomena through existing knowledge, and the structure of that knowledge decides how we will interpret them. Bias cannot be removed, but it can be noticed. Only by knowing which assumptions we have made can we know where to revise when we meet something our old knowledge cannot explain.

### 7.1 Learning only from demonstrations never covers your own mistakes

What follows borrows a few terms from machine learning to discuss human learning. It takes only their structural similarity and makes no claim that the mechanisms are the same.

Reinforcement learning distinguishes two sources of experience. On-policy learning uses experience produced by the learner acting according to its own current way of doing things; off-policy learning uses experience produced by some other policy, such as an expert's demonstrations.

Reading a textbook, studying worked examples, asking an AI directly for the solution to a problem: all of these are off-policy learning. What one sees is the path taken by a more mature way of doing things. This kind of learning is efficient; good experience comes cheaply. But research on imitation learning points out its cost. An expert's demonstrations contain only the states an expert would pass through, not the states a learner enters after making a mistake. The learner can learn very well what to do in every demonstrated state, but once a single step goes astray in their own attempt, they are in a state the demonstrations never covered, do not know what to do there, and so drift further. Errors accumulate this way.

Solving problems yourself, deriving things yourself, writing code yourself: this is on-policy learning. The states you pass through are determined by your current knowledge and habits, and the mistakes that appear are the ones you actually make, so what you learn is precisely what to do in the places you will really end up. It is slow and costly, but it covers the distribution you will actually meet when solving problems on your own.

The DAgger algorithm in imitation learning combines the two: first let the learner act by its own policy, then have the expert label the correct action in the states the learner actually reached, and add those labels to training. For human learning, this means trying independently first and then asking a teacher or an AI to point out problems in the work you actually produced, rather than asking for a model answer at the outset.

### 7.2 Following a derivation and producing one are two different abilities

This happens often when reading a textbook: you follow a derivation line by line, understand every step, can even say why each step holds; then you close the book and try it yourself, and by the second step you no longer know how to go on.

The training of sequence models has a corresponding phenomenon. Autoregressive models are usually trained with teacher forcing: at every step the input is the correct preceding text from the training data, and the model only has to learn to predict the next token given correct context. At generation time no correct context is available; each step's input is the model's own output from the previous step. Once one step goes wrong, the subsequent inputs fall in a distribution rarely seen during training, and the error grows. This mismatch between training and use is called exposure bias: during training, the model's inputs never contain its own mistakes.

Following a derivation in a book is learning under teacher forcing. The book supplies the correct context at every step, and the reader's task is to judge why the next step holds. That is real understanding, but only half of it. The other half, which independent derivation requires, is choosing the next step yourself when the preceding steps were written by you and may be wrong, noticing that you have gone astray, and backing up. Reading derivations alone never exercises this half. The gap between understanding and being able to derive has the same structure as exposure bias: the conditions of the input during learning differ from the conditions during independent use.

Scheduled sampling is a training method aimed at exposure bias: early in training the model mostly uses correct context, and the proportion of its own outputs is then raised gradually. Applied to human learning, this means first understanding a derivation, then covering a few steps and filling them in yourself, gradually covering more, until you can carry out the whole derivation on your own.

What the two examples share is that the states passed through during learning are produced by the correct way of doing things, while the states passed through in use are produced by one's own way. A learner who only watches demonstrations has never seen the places where they themselves would go wrong; someone who only follows correct derivations has never practiced carrying on from their own mistakes. The remedy points the same way in both: let your own way of doing things into the training.

Understanding a technique is the same. Reading its definition and designing something yourself for a new problem are two different abilities.

## Coda

This essay started from how people know the world. It discussed the limits of perception, the lossiness of representation, and why the quality of a representation can only be compared under a standard chosen in advance, and then mapped this discussion onto the components of deep learning. Setting, framework and image, together with data, ruler and solving: most techniques in deep learning can be understood by placing them in these positions.

What these choices have to answer is how, with limited perception and limited representation, to see as much of the world as possible. The question existed before machine learning, and people have always answered it with the senses, with language and with mathematics. Deep learning offers a new way of answering it, letting part of what could not be said be built into representations too. Whether building an effective representation amounts to understanding the phenomenon, and, when two models with entirely different internal structures give the same results on the same data, which part of the world each of them has grasped, are questions this essay leaves unanswered.

## Acknowledgments

My thanks to Prof. Martin Zhang of CMU 02-620 Machine Learning for Scientists for his deep grounding in statistical learning and his clear, accessible teaching; to Prof. Bhiksha Raj of CMU 11-685 Introduction to Deep Learning for generously sharing a panoramic view of deep learning's history, theory and technical detail; and to Prof. Matt Gormley and Prof. Aran Nayebi of CMU 10-623 Generative AI for taking apart and teaching the theory and techniques behind generative AI and its many fast-moving models.

## References

- Rahimi, A., & Recht, B. (2017). Reflections on random kitchen sinks. NeurIPS Test of Time Award talk.
- Bergson, H. (1907). L’Évolution créatrice [Creative Evolution]. Paris: Alcan.
- von Uexküll, J. (1934). Streifzüge durch die Umwelten von Tieren und Menschen [A Foray into the Worlds of Animals and Humans]. Berlin: Springer.
- Shannon, C. E. (1948). A mathematical theory of communication. Bell System Technical Journal, 27, 379–423, 623–656.
- Shannon, C. E. (1959). Coding theorems for a discrete source with a fidelity criterion. IRE National Convention Record, 7(4), 142–163.
- Cover, T. M., & Thomas, J. A. (2006). Elements of Information Theory (2nd ed.). Wiley.
- Polanyi, M. (1966). The Tacit Dimension. Garden City, NY: Doubleday.
- Cybenko, G. (1989). Approximation by superpositions of a sigmoidal function. Mathematics of Control, Signals and Systems, 2(4), 303–314.
- Hornik, K. (1991). Approximation capabilities of multilayer feedforward networks. Neural Networks, 4(2), 251–257.
- Bengio, Y., Courville, A., & Vincent, P. (2013). Representation learning: A review and new perspectives. IEEE Transactions on Pattern Analysis and Machine Intelligence, 35(8), 1798–1828.
- Poplin, R., et al. (2018). Prediction of cardiovascular risk factors from retinal fundus photographs via deep learning. Nature Biomedical Engineering, 2(3), 158–164.
- Wolpert, D. H. (1996). The lack of a priori distinctions between learning algorithms. Neural Computation, 8(7), 1341–1390.
- Hubel, D. H., & Wiesel, T. N. (1962). Receptive fields, binocular interaction and functional architecture in the cat’s visual cortex. Journal of Physiology, 160(1), 106–154.
- Fukushima, K. (1980). Neocognitron: A self-organizing neural network model for a mechanism of pattern recognition unaffected by shift in position. Biological Cybernetics, 36, 193–202.
- Ronneberger, O., Fischer, P., & Brox, T. (2015). U-Net: Convolutional networks for biomedical image segmentation. MICCAI.
- Vaswani, A., et al. (2017). Attention is all you need. NeurIPS.
- Peebles, W., & Xie, S. (2023). Scalable diffusion models with transformers. ICCV.
- Kingma, D. P., & Welling, M. (2014). Auto-encoding variational Bayes. ICLR.
- Higgins, I., et al. (2017). β-VAE: Learning basic visual concepts with a constrained variational framework. ICLR.
- Sohl-Dickstein, J., et al. (2015). Deep unsupervised learning using nonequilibrium thermodynamics. ICML.
- Ho, J., Jain, A., & Abbeel, P. (2020). Denoising diffusion probabilistic models. NeurIPS.
- Lipman, Y., et al. (2023). Flow matching for generative modeling. ICLR.
- Chen, T., Kornblith, S., Norouzi, M., & Hinton, G. (2020). A simple framework for contrastive learning of visual representations. ICML.
- Rombach, R., et al. (2022). High-resolution image synthesis with latent diffusion models. CVPR.
- Harris, Z. S. (1954). Distributional structure. Word, 10(2–3), 146–162.
- Firth, J. R. (1957). A synopsis of linguistic theory, 1930–1955. In Studies in Linguistic Analysis (pp. 1–32). Oxford: Blackwell.
- Barlow, H. B. (1961). Possible principles underlying the transformations of sensory messages. In Sensory Communication (pp. 217–234). MIT Press.
- Rao, R. P. N., & Ballard, D. H. (1999). Predictive coding in the visual cortex. Nature Neuroscience, 2(1), 79–87.
- Williams, R. J., & Zipser, D. (1989). A learning algorithm for continually running fully recurrent neural networks. Neural Computation, 1(2), 270–280.
- Ross, S., Gordon, G., & Bagnell, D. (2011). A reduction of imitation learning and structured prediction to no-regret online learning. AISTATS.
- Bengio, S., Vinyals, O., Jaitly, N., & Shazeer, N. (2015). Scheduled sampling for sequence prediction with recurrent neural networks. NeurIPS.
- Ranzato, M., Chopra, S., Auli, M., & Zaremba, W. (2016). Sequence level training with recurrent neural networks. ICLR.
