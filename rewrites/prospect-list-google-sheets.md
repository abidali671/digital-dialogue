TITLE: Build a Local Prospect List in Google Sheets: Free Template

SLUG: prospect-list-google-sheets

CATEGORY: Freelancing

SHORT DESCRIPTION: Build a local prospect list in Google Sheets with 18 columns, a score out of 10, and copy-ready formulas that show which business to contact next and when.

TAGS: Freelancing, Google Sheets, Lead Generation

KEYWORDS: prospect list in Google Sheets, prospect list template, lead scoring, local businesses, follow-up date, spreadsheet formulas

FAQS: [{"question":"How many businesses should be on the list?","answer":"Start with 20 to 30 in one trade and area. That is enough to compare scores and small enough to research each one. Add more when most rows have been contacted or closed."},{"question":"Can the sheet be used on a phone?","answer":"Yes, the Google Sheets app can edit rows and dropdowns. Building the rules is easier on a computer, so set the sheet up there and use the phone for updates after a visit or call."},{"question":"Can the list be filled by a Google Maps scraper?","answer":"Google's terms restrict mass downloading and scraping of Maps content. Adding businesses by hand is slower, but it also produces the personal observation that a good message needs."},{"question":"When should a freelancer move from a sheet to a CRM?","answer":"Consider it when several people edit the list, when reminders are missed despite a regular routine, or when emails and calls must be recorded automatically. For one person, a sheet is often enough."}]

CONTENT:
A local prospect list in Google Sheets needs three things: one row for each business, a score that shows who to contact first, and a date that shows what to do next. The template below has 18 columns and two main formulas, and can be built in about 20 minutes.

It is designed for freelancers who find local businesses by hand and contact a small number each week. Most free lead templates are made for sales teams and depend on company size, email opens or paid add-ons. None of those help much with a bakery or a clinic in one part of a city.

## Download the free template

[Download the prospect list template (.xlsx)](/templates/local-prospect-list-template.xlsx). It includes the columns, scoring, dropdowns, warning colours and summary counts described below.

To open it in Google Sheets:

1. Upload the file to Google Drive and open it.
2. Choose File, then Save as Google Sheets.
3. In the Prospects tab, clear the text in the two example rows, but leave columns M and N, which hold the formulas.

The sections below explain each part, and show how to build the same sheet by hand.

## Plan the tabs

Create a new spreadsheet with three tabs:

- **Prospects:** the main list, one row per business.
- **Lists:** the choices for the dropdown menus.
- **Summary:** a few counts for the weekly review.

Name the first tab exactly "Prospects", because the summary formulas refer to it.

## The 18 columns of the prospect list template

Enter these headings in row 1 of the Prospects tab:

- **A Business:** the name customers use.
- **B Trade:** for example, dentist or salon.
- **C Area:** the neighbourhood or town.
- **D Source link:** the listing, website or social page that was checked.
- **E Contact person:** the owner or manager, if known.
- **F Contact detail:** the public number, email or page of the business.
- **G Observation:** the problem, in one original sentence.
- **H Need**, **I Active**, **J Reachable**, **K Budget**, **L Fit:** five scores from 0 to 2.
- **M Score:** calculated.
- **N Priority:** calculated.
- **O Stage:** chosen from a dropdown.
- **P Last contact:** a date.
- **Q Next action:** one short task.
- **R Next date:** the follow-up date for that task.

Column G matters most. "Old website" is too general. "The booking button leads to an error page on a phone" can be used directly in the first message.

Keep only the information needed for contact. Use business details that are public, avoid private notes about people, and limit who can open the file.

## Lead scoring from 0 to 10

Give each of the five points 0, 1 or 2:

- **Need:** 0 for no visible problem, 1 for a small one, 2 for a problem that affects customers.
- **Active:** 0 for no sign of life in a year, 1 for some activity, 2 for reviews or posts in the last three months.
- **Reachable:** 0 for no working contact, 1 for a general contact, 2 for a direct route to the owner.
- **Budget:** 0 for no sign of spending, 1 for some, 2 for clear signs such as staff, branches or advertising.
- **Fit:** 0 for outside the service, 1 for possible, 2 for similar to past work or a finished sample.

The score is an opinion in number form. Its value is that every business is judged by the same questions. It does not show how likely a sale is.

## Add the spreadsheet formulas

Type this in M2 to add the five points. The cell stays empty until all five are entered:

```
=IF(COUNT(H2:L2)<5,"",SUM(H2:L2))
```

Type this in N2 to turn the total into a priority:

```
=IF(M2="","",IF(H2=0,"Drop",IF(M2>=8,"A",IF(M2>=5,"B","C"))))
```

Select M2 and N2, then drag the small handle down to row 500. If the spreadsheet shows an error, the regional settings may require semicolons instead of commas.

The second formula marks every business without a visible need as "Drop", even if the other scores are high. A busy, wealthy business that has no problem to solve is not a prospect yet.

Two hypothetical rows show the result:

- **Salon, booking link broken:** 2, 2, 1, 1 and 2 give 8, so the priority is A.
- **Restaurant, good website:** 0, 2, 2, 2 and 1 give 7, but the priority is Drop.

## Add dropdowns and warning colours

**Stage menu.** In the Lists tab, write these stages in A1 to A6: New, Contacted, Replied, Proposal, Won, Closed. Then select O2 to O500 in Prospects, choose Insert and Dropdown, and use "Dropdown from a range". Google's [dropdown help page](https://support.google.com/docs/answer/186103?hl=en) shows each step.

**Score limits.** Add a dropdown with 0, 1 and 2 to the cells from H2 to L500. This prevents a typing error from changing the order.

**Late follow-ups.** Select A2 to R500, open Format and Conditional formatting, choose "Custom formula is", and enter:

```
=AND($R2<>"",$R2<TODAY(),$O2<>"Won",$O2<>"Closed")
```

Choose a light red fill. Rows with a missed follow-up date now stand out.

**Duplicates.** Add a second rule for the same cells with a yellow fill:

```
=AND($A2<>"",COUNTIFS($A$2:$A$500,$A2,$C$2:$C$500,$C2)>1)
```

It highlights the same business name entered twice in one area. Google's [conditional formatting page](https://support.google.com/docs/answer/78413?hl=en) explains how the rules work.

Finally, freeze row 1 and add a filter to the headings. Use a filter view if another person also works in the file, so that sorting does not disturb them.

## Build the summary tab

Four numbers are enough. Write a label in column A and the formula in column B:

```
Open A prospects   =COUNTIFS(Prospects!N2:N500,"A",Prospects!O2:O500,"New")
Due or late        =COUNTIFS(Prospects!R2:R500,"<="&TODAY(),Prospects!O2:O500,"<>Won",Prospects!O2:O500,"<>Closed")
In conversation    =COUNTIF(Prospects!O2:O500,"Replied")+COUNTIF(Prospects!O2:O500,"Proposal")
Won                =COUNTIF(Prospects!O2:O500,"Won")
```

Below them, this formula lists every business that needs attention today:

```
=IFERROR(FILTER(Prospects!A2:R500,Prospects!R2:R500<>"",Prospects!R2:R500<=TODAY(),Prospects!O2:O500<>"Won",Prospects!O2:O500<>"Closed"),"Nothing due")
```

Leave enough empty space under and beside it, because the result fills several rows and columns.

## Fill the list without scraping

Choose one trade and one area, then add businesses one at a time from several places:

- Map listings and local search results
- Shop signs, markets and business parks
- Instagram and Facebook pages
- Trade associations and event exhibitor lists
- Recommendations from clients and suppliers

Google's [additional terms for Maps](https://www.google.com/help/terms_maps/) do not allow mass downloading or bulk feeds of its content. Use the listing to find a business, confirm the contact details on its own page or sign, and write the observation in original words.

About three minutes per business is realistic for a first check. Twenty businesses therefore take an hour. If no problem is visible after three minutes, leave the business out instead of adding an empty row.

## Use the list every week

1. **Monday:** add 10 businesses and score them.
2. **Tuesday:** write to the five best with priority A, then set the stage and the next date.
3. **Thursday:** open the Summary tab and complete everything that is due.
4. **Friday:** close rows that are finished and note the reason in column Q.

Follow one rule throughout: no open row without a next date. The [cold email guide](/blogs/freelancing/freelance-cold-email-clients) helps with the first message, and the [discovery call questions](/blogs/freelancing/freelance-discovery-call-questions) help when an owner replies.

Never delete a business that asked not to be contacted. Set the stage to Closed, write "do not contact" in column Q and leave the date empty. Otherwise it may be added again later.

## Improve the score after 30 contacts

Filter the rows that received a reply and compare them with the others. If most replies came from businesses with a direct contact, "Reachable" deserves more weight. To double it, change the formula in M2 to:

```
=IF(COUNT(H2:L2)<5,"",SUM(H2:L2)+J2)
```

The maximum becomes 12, so raise the limits in N2 as well, for example to 9 and 6. Change only one weight at a time. With small numbers, a few friendly owners can make a weak rule look good.

For the first session, build the Prospects tab, enter five real businesses and check that the scores match common sense. The colours and the summary can be added the next day, when there are already rows to test them on.
