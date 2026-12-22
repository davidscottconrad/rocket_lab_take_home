# Methodology

## Summary

- **Plan:** I gave Claude the brief and my stack (FastAPI, in-memory storage, Vue and AWS) and reviewed its plan.
- **Build:** An Opus command agent ran the work through other agents, while I reviewed with the main agent.
- **Deploy:** AWS Lightsail, chosen for its simplicity on a small project.
- **Test and review:** I tested the UI and APIs by hand, then went through the code file by file and route by route.
- **Final check:** A last agent review and my own pass through the requirements.

## Details

1. I gave Claude the context, including the emails showing I was allowed to use Claude Code, the whole PDF, and the general framework I wanted to use: FastAPI for its Swagger for easy testing, an in-memory repository for the database, and a Vue frontend, as that's the frontend I have the most experience with.

   I then asked it to write a plan of action. I also asked it to add the plan for deployment, as I wanted to use AWS. I told it I would create an IAM user for it and give it access to that user via the CLI, so it could deploy everything for me.

   The most important thing I did here was to tell it to use an Opus command agent on medium effort. That agent should handle the building of all the pieces of the application. It should spin up agents with a model level and thinking effort of its choosing for cost vs. performance. This allowed me to talk to the main agent to make changes and get reviews, while the command agent continued working.

2. I reviewed the plan of action and made a few small adjustments. Then I created a repository in GitHub and gave it to Claude to add to the plan. Then I told it to start the work.

3. I let it complete the entire project by itself. Then I did some simple manual testing to confirm it was working. I had it commit.

4. After that commit, I deployed it on AWS, before doing my first review. Claude chose to use AWS Lightsail (its container service) because it was an all-in-one service for simple applications like this one. I didn't need to wrangle with ECR, ECS or any other AWS service for this small project. For production systems, I prefer to use those, or Lambda, with infrastructure as code. But for this project Lightsail was perfect.

   In a production environment, I would test locally first, then in dev, then do a PR and review to staging before going to prod.

5. In the initial testing, I saw some of the text boxes were different shapes, so I sent Claude a screenshot of them and asked it to update them. I also noticed right away that the search for satellite name required a user to know the satellite name to find it. So I asked Claude to add an autocomplete on keypress in that field, so one letter could show the satellites, or if you entered the field you would see all the options. I also noticed the page wouldn't refresh after adding a new entry, so I asked Claude to auto-refresh and to add a manual refresh button as a fallback. After this, I was happy with the way it looked from a user's perspective.

   I moved on to testing the APIs thoroughly through Swagger. I chose FastAPI because it natively creates a Swagger for easy testing. I started testing by adding good values that should work for each of the APIs. After doing so, I started adding bad values to check the error handling. Once I was satisfied, I asked Claude to commit and I started a code review.

6. After the commit, I started to review the code myself. I started with the backend. I went through each file in this order: `main.py`, `repository.py`, `schemas.py` and `routes.py`.

   I noticed there was an entire file for validating the ISO date. I thought there might be a function or library for that already, so I asked Claude to find one. It found `python-dateutil`. I reviewed it, decided that was better and had it change it out.

   After I had a good understanding of what each file did, I went through the code as a trace starting at the routes. I did this for each route.

   After that I went through the Vue JS. First I understood the main page framework, but then moved on to understanding Pinia as our state management tool.

7. After doing a final inspection, I wrote this report and went through each of the requirements again to double-check everything. I also asked Claude to do one more review by testing like a human would, to see if it found any issues. It found:

   - Form error messages stayed after a field was corrected, until the form was submitted again.
   - An empty satellite ID filter (`?satelliteId=`) returned nothing instead of everything.
   - There was no tab icon.
   - A newly added entry could be hidden by an active filter, with no confirmation.
   - Some unusual ISO 8601 date formats were rejected.
   - On narrow screens, you have to scroll the table sideways to reach Delete.

   I asked it to fix the first five and redeploy, and I tested them myself. I reviewed the last one and decided mobile is out of scope for this project.

8. Finally, I reviewed the packaging, including this document and the repo, and submitted it through the link in the email.
