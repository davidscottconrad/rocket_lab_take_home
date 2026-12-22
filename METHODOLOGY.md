# Methodology

## Summary

- **Plan:** I gave Claude the brief and my stack (FastAPI, in-memory storage, Vue and AWS) and reviewed its plan.
- **Build:** An Opus command agent ran the work through other agents, while I reviewed with the main agent.
- **Deploy:** AWS Lightsail, chosen for its simplicity on a small project.
- **Test and review:** I tested the UI and APIs by hand, then went through the code file by file and route by route.
- **Final check:** A last agent review and my own pass through the requirements.

## Details

### Plan

I gave Claude the context, including the emails showing I was allowed to use Claude Code, the whole PDF, and the general framework I wanted to use: FastAPI, because its built-in Swagger makes testing easy; an in-memory repository for the database; and a Vue frontend, as that's the framework I have the most experience with.

I then asked it to write a plan of action, including a plan for deployment, as I wanted to use AWS. I told it I would create an IAM user and give it CLI access to that user, so it could deploy everything for me.

The most important thing I did at this stage was to tell it to use an Opus command agent on medium effort. That agent would handle building all the pieces of the application, spinning up other agents and choosing each one's model and thinking effort to balance cost and performance. This let me talk to the main agent to make changes and get reviews while the command agent kept working.

I reviewed the plan of action and made a few small adjustments. Then I created a GitHub repository, gave it to Claude to add to the plan, and told it to start the work.

### Execute

I let it complete the entire project by itself, then did some simple manual testing to confirm it was working, and had it commit.

After that commit, I deployed it on AWS, before doing my first review. Claude chose AWS Lightsail (its container service) because it's an all-in-one service for simple applications like this one. I didn't need to wrangle with ECR, ECS or any other AWS service for this small project. For production systems, I prefer to use those, or Lambda, with infrastructure as code, but for this project Lightsail was perfect.

In a production environment, I would test locally first, then in dev, and then open a PR for review into staging before going to prod.

### Review

In the initial testing, I saw that some of the text boxes were different shapes, so I sent Claude a screenshot and asked it to fix them. I also noticed right away that searching by satellite name required the user to already know the name. So I asked Claude to add autocomplete to that field, so that typing a single letter would show matching satellites, and just clicking into the field would show all the options. I also noticed the page wouldn't refresh after adding a new entry, so I asked Claude to make it refresh automatically and to add a manual refresh button as a fallback. After this, I was happy with how it looked from a user's perspective.

I also asked Claude to do one more review by testing like a human would, to see if it found any issues. It found:

- Form error messages stayed after a field was corrected, until the form was submitted again.
- An empty satellite ID filter (`?satelliteId=`) returned nothing instead of everything.
- There was no tab icon.
- A newly added entry could be hidden by an active filter, with no confirmation.
- Some unusual ISO 8601 date formats were rejected.
- On narrow screens, you have to scroll the table sideways to reach Delete.

I asked it to fix the first five and redeploy, and I tested them myself. I reviewed the last one and decided that mobile was out of scope for this project.

I then moved on to testing the APIs thoroughly through Swagger. I chose FastAPI because it generates a Swagger page natively, which makes testing easy. I started with good values that should work for each of the APIs, then moved on to bad values to check the error handling. Once I was satisfied, I asked Claude to commit and I started a code review.

After the commit, I started reviewing the code myself, beginning with the backend. I went through each file in this order: `main.py`, `repository.py`, `schemas.py` and `routes.py`.

I noticed there was an entire file for validating the ISO date. I thought there might already be a function or library for that, so I asked Claude to find one. It found `python-dateutil`. I reviewed it, decided it was better and had Claude swap it in.

Once I had a good understanding of what each file did, I traced through the code for each route, starting at the route itself.

After that, I went through the Vue JS. First I learned how the main page was put together, then moved on to understanding Pinia, our state management tool.

### Second review

After doing a final inspection, I wrote this report and went through each of the requirements again to double-check everything.

### Write-up

I wrote out the methodology in my own words, then asked Claude to add titles, clean it up without changing any of my context, and add a summary at the top.

### Turn in

Finally, I reviewed the packaging, including this document and the repo, and submitted it through the link in the email.
