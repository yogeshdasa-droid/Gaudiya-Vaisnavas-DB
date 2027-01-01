use super::*;

#[test]
fn a_piece_is_found_whole_not_by_its_start() {
    // two entries that begin alike: the second one is taken, and only it
    let full = "## GOVINDA\n\nHe was a disciple of Śyāmānanda Prabhu. (Premavilāsa 20)\n\n## GOVINDA\n\nHe was a disciple of Śrīnivāsa Ācārya Prabhu. (Karṇānanda 1)\n\n## GOVINDA\n\nHe was a disciple of Rasikānanda Prabhu.\n";
    let (a, b) = find_fragment(full, "## GOVINDA\n\nHe was a disciple of Śrīnivāsa Ācārya Prabhu. (Karṇānanda 1)").unwrap();
    assert_eq!(full[a..b].trim(), "## GOVINDA\n\nHe was a disciple of Śrīnivāsa Ācārya Prabhu. (Karṇānanda 1)");
    // as selected on screen (no marks): the same
    let (a, b) = find_fragment(full, "He was a disciple of Śrīnivāsa Ācārya Prabhu. (Karṇānanda 1)").unwrap();
    assert_eq!(full[a..b].trim(), "He was a disciple of Śrīnivāsa Ācārya Prabhu. (Karṇānanda 1)");
    // with a link inside: by its first and last words, still the right one
    let linked = full.replace("Śrīnivāsa Ācārya", "[[Śrīnivāsa Ācārya#ficha-5|Śrīnivāsa]]");
    let (a, b) = find_fragment(&linked, "He was a disciple of Śrīnivāsa Prabhu. (Karṇānanda 1)").unwrap();
    assert!(linked[a..b].contains("Karṇānanda") && !linked[a..b].contains("Śyāmānanda"));
}

#[test]
fn a_merge_can_be_undone() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str, notes: &str| {
        new_person(c, &PersonFields { name: name.into(), notes: notes.into(), ..Default::default() }).unwrap()
    };
    let guru = p(&mut conn, "Śrī Nityānanda", "");
    let stays = p(&mut conn, "Nārāyaṇa", "1. Brother of Dāmodara.");
    let goes = p(&mut conn, "Nārāyaṇa Paṇḍit", "Of the branch of Śrī Caitanya.");
    let disciple = p(&mut conn, "Gopāla", "");
    // the one that goes is in the tree, with a disciple, a picture and a "not the same" pair
    move_person(&mut conn, guru, Some(TreePlace { parent: None, before: None })).unwrap();
    move_person(&mut conn, goes, Some(TreePlace { parent: Some(guru), before: None })).unwrap();
    move_person(&mut conn, disciple, Some(TreePlace { parent: Some(goes), before: None })).unwrap();
    conn.execute("INSERT INTO person_photos(person_id, mime, data) VALUES(?1, 'image/png', x'0102ff')", [goes]).unwrap();
    mark_distinct(&mut conn, &[goes, disciple]).unwrap();

    merge_persons(&mut conn, stays, &[goes]).unwrap();
    assert!(get_fields(&conn, goes).is_err(), "it went away");
    assert_eq!(tree_parent(&conn, disciple).unwrap(), Some(Some(stays)), "its disciple went to the one that stays");
    let merges = list_merges(&conn, stays).unwrap();
    assert_eq!(merges[0].names, vec!["Nārāyaṇa Paṇḍit".to_string()]);

    undo_merge(&mut conn, merges[0].id).unwrap();
    assert_eq!(get_fields(&conn, goes).unwrap().notes, "Of the branch of Śrī Caitanya.");
    assert_eq!(get_fields(&conn, stays).unwrap().notes, "1. Brother of Dāmodara.");
    assert_eq!(get_fields(&conn, stays).unwrap().aka, "");
    assert_eq!(tree_parent(&conn, goes).unwrap(), Some(Some(guru)));
    assert_eq!(tree_parent(&conn, disciple).unwrap(), Some(Some(goes)));
    assert_eq!(tree_parent(&conn, stays).unwrap(), None, "the one that stays was not in the tree");
    let photo: Vec<u8> = conn.query_row("SELECT data FROM person_photos WHERE person_id = ?1", [goes], |r| r.get(0)).unwrap();
    assert_eq!(photo, vec![1, 2, 255]);
    assert!(conn.query_row("SELECT 1 FROM person_photos WHERE person_id = ?1", [stays], |_| Ok(())).optional().unwrap().is_none());
    assert_eq!(list_distinct(&conn).unwrap(), vec![(goes.min(disciple), goes.max(disciple))]);
    assert!(list_merges(&conn, stays).unwrap().is_empty(), "undone only once");
}

#[test]
fn relate_writes_both_records() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str, guru: &str, disciples: &str| {
        new_person(c, &PersonFields { name: name.into(), guru: guru.into(), disciples: disciples.into(), ..Default::default() }).unwrap()
    };
    let cai = p(&mut conn, "Śrī Caitanya Mahāprabhu", "", "Nityānanda, Śrī Jīva Gosvāmī");
    let rupa = p(&mut conn, "Śrī Rūpa Gosvāmī", "", "Raghunātha Dāsa Gosvāmī");
    let jiva = p(&mut conn, "Śrī Jīva Gosvāmī", "Sri Caitanya Mahaprabhu", "");
    let f = |c: &Connection, id: i64| get_fields(c, id).unwrap();

    // Jīva under Rūpa (dīkṣā), out of Mahāprabhu's list
    assert_eq!(relate(&mut conn, jiva, rupa, "diksa", Some(cai)).unwrap(), 3);
    assert_eq!(f(&conn, jiva).guru, "Śrī Rūpa Gosvāmī");
    assert_eq!(f(&conn, rupa).disciples, "Raghunātha Dāsa Gosvāmī, Śrī Jīva Gosvāmī");
    assert_eq!(f(&conn, cai).disciples, "Nityānanda");
    assert_eq!(relate(&mut conn, jiva, rupa, "diksa", None).unwrap(), 0, "not twice");

    // a second, śikṣā guru is added with its label
    relate(&mut conn, jiva, cai, "siksa", None).unwrap();
    assert_eq!(f(&conn, jiva).guru, "Śrī Rūpa Gosvāmī, Śrī Caitanya Mahāprabhu (śikṣā)");
    assert_eq!(f(&conn, cai).disciples, "Nityānanda, Śrī Jīva Gosvāmī (śikṣā)");
    // an associate is not written as disciple
    let srivasa = p(&mut conn, "Śrīvāsa Paṇḍita", "", "");
    assert_eq!(relate(&mut conn, srivasa, cai, "associate", None).unwrap(), 0);
    // sannyāsa, veśa and śikṣā por vāṇī, with their labels
    let kesava = p(&mut conn, "Keśava Bhāratī", "", "");
    relate(&mut conn, cai, kesava, "sannyasa", None).unwrap();
    assert_eq!(f(&conn, cai).guru, "Keśava Bhāratī (sannyāsa)");
    assert_eq!(f(&conn, kesava).disciples, "Śrī Caitanya Mahāprabhu (sannyāsa)");
    let visva = p(&mut conn, "Viśvanātha Cakravartī", "Rādhā-ramaṇa Cakravartī", "");
    relate(&mut conn, visva, rupa, "vani", None).unwrap();
    assert_eq!(f(&conn, visva).guru, "Rādhā-ramaṇa Cakravartī, Śrī Rūpa Gosvāmī (śikṣā through vāṇī)");
    relate(&mut conn, srivasa, rupa, "vesa", None).unwrap();
    assert_eq!(f(&conn, srivasa).guru, "Śrī Rūpa Gosvāmī (bābājī veśa)");
    assert!(set_tree_kind(&conn, rupa, "vani").is_ok() && set_tree_kind(&conn, rupa, "otro").is_err());
    // taken out again from both records
    assert_eq!(unrelate(&mut conn, cai, kesava).unwrap(), 2);
    assert_eq!(f(&conn, cai).guru, "");
    assert_eq!(f(&conn, kesava).disciples, "");
}

#[test]
fn move_text_takes_a_piece_to_another_record() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str| new_person(c, &PersonFields { name: name.into(), ..Default::default() }).unwrap();
    let hari = p(&mut conn, "Haridāsa");
    let other = p(&mut conn, "Haridāsa Ācārya");
    let doc = create_doc(&mut conn, Some(hari), "Haridāsa", "Biografías").unwrap();
    let text = "## HARIDĀSA
He was a disciple of Śyāmānanda Prabhu.

## HARIDĀSA
He was the son of **Nṛsiṁha**, the chief of [Brāhmaṇa-kūla](x).
He passed away on the eleventh lunar day.

## HARIDĀSA
A resident of Orissa.
";
    save_section(&mut conn, doc, 0, text).unwrap();
    // as selected on screen: no Markdown marks
    let sel = "HARIDĀSA He was the son of Nṛsiṁha, the chief of Brāhmaṇa-kūla. He passed away on the eleventh lunar day.";
    let new = move_text(&mut conn, doc, sel, other, "Haridāsa Ācārya").unwrap();
    let body = |id: i64| -> String {
        conn.query_row("SELECT group_concat(text, '') FROM sections WHERE doc_id = ?1", [id], |r| r.get(0)).unwrap()
    };
    assert_eq!(body(new), "## HARIDĀSA
He was the son of **Nṛsiṁha**, the chief of [Brāhmaṇa-kūla](x).
He passed away on the eleventh lunar day.");
    assert!(body(doc).contains("Śyāmānanda") && body(doc).contains("Orissa") && !body(doc).contains("Nṛsiṁha"));
    let owner: i64 = conn.query_row("SELECT person_id FROM docs WHERE id = ?1", [new], |r| r.get(0)).unwrap();
    assert_eq!(owner, other);
    assert!(move_text(&mut conn, doc, "words that are not there", other, "x").is_err());
    // a short piece (7 to 11 words): its first and last six words overlap
    let new = move_text(&mut conn, doc, "HARIDĀSA He was a disciple of Śyāmānanda Prabhu.", other, "x").unwrap();
    let short: String = conn.query_row("SELECT group_concat(text, '') FROM sections WHERE doc_id = ?1", [new], |r| r.get(0)).unwrap();
    assert_eq!(short, "## HARIDĀSA\nHe was a disciple of Śyāmānanda Prabhu.");
}

#[test]
fn sync_tree_writes_the_tree_in_the_records() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str, disciples: &str| new_person(c, &PersonFields { name: name.into(), disciples: disciples.into(), ..Default::default() }).unwrap();
    let bs = p(&mut conn, "Bhaktisiddhānta Sarasvatī", "Bhakti Rakṣaka Śrīdhara");
    let sridhara = p(&mut conn, "Bhakti Rakṣaka Śrīdhara", "");
    let kesava = p(&mut conn, "Bhakti Prajñāna Keśava", "");
    let bv = p(&mut conn, "Bhaktivinoda Ṭhākura", "");
    move_person(&mut conn, bs, Some(TreePlace { parent: None, before: None })).unwrap();
    move_person(&mut conn, bv, Some(TreePlace { parent: None, before: None })).unwrap();
    move_person(&mut conn, sridhara, Some(TreePlace { parent: Some(bs), before: None })).unwrap();
    move_person(&mut conn, kesava, Some(TreePlace { parent: Some(bs), before: None })).unwrap();
    set_links(&mut conn, bs, &[(bv, "siksa".into())]).unwrap();

    // first only what would change: nothing is written
    let plan = sync_tree(&mut conn, false).unwrap();
    let of = |id: i64| plan.iter().find(|c| c.id == id).unwrap();
    assert_eq!(of(bs).disciples, ["Bhakti Prajñāna Keśava"], "Śrīdhara was there already");
    assert_eq!(of(bs).gurus, ["Bhaktivinoda Ṭhākura (śikṣā)"]);
    assert_eq!(of(kesava).gurus, ["Bhaktisiddhānta Sarasvatī"]);
    assert_eq!(get_fields(&conn, kesava).unwrap().guru, "");
    // then written, and a second time there is nothing left to do
    assert_eq!(sync_tree(&mut conn, true).unwrap().len(), 4);
    assert_eq!(get_fields(&conn, bs).unwrap().disciples, "Bhakti Rakṣaka Śrīdhara, Bhakti Prajñāna Keśava");
    assert_eq!(get_fields(&conn, bv).unwrap().disciples, "Bhaktisiddhānta Sarasvatī (śikṣā)");
    assert!(sync_tree(&mut conn, true).unwrap().is_empty());

    // a name with a comma is turned round, so that the list keeps it whole
    let nit = p(&mut conn, "Nityānanda Prabhu, Śrīla", "");
    relate(&mut conn, nit, bs, "diksa", None).unwrap();
    assert!(get_fields(&conn, bs).unwrap().disciples.ends_with(", Śrīla Nityānanda Prabhu"));
    assert_eq!(relate(&mut conn, nit, bs, "diksa", None).unwrap(), 0, "found again by its name");
}

#[test]
fn parampara() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let tx = conn.transaction().unwrap();
    let [cai, rupa, jiva, sanatana, x] = ["Caitanya Mahaprabhu", "Rupa", "Jiva Gosvami", "Sanatana Gosvami", "Zz Prueba"]
        .map(|n| create_person(&tx, n).unwrap());
    tx.commit().unwrap();
    assert_eq!(seed_parampara(&mut conn).unwrap(), 4);
    assert_eq!(seed_parampara(&mut conn).unwrap(), 0, "only once");
    let kids = |c: &Connection, p: Option<i64>| tree_children(c, p).unwrap();
    assert_eq!(kids(&conn, None), vec![cai]);
    assert_eq!(kids(&conn, Some(cai)), vec![rupa, sanatana]);
    assert_eq!(kids(&conn, Some(rupa)), vec![jiva]);
    let list = crate::search::list_persons(&conn).unwrap();
    assert_eq!(list.iter().filter(|p| p.tree.is_some()).count(), 4);
    assert_eq!(list.iter().find(|p| p.id == jiva).unwrap().tree.as_ref().unwrap().parent, Some(rupa));
    // reorder, add, and refuse a guru under his own disciple
    move_person(&mut conn, sanatana, Some(TreePlace { parent: Some(cai), before: Some(rupa) })).unwrap();
    assert_eq!(kids(&conn, Some(cai)), vec![sanatana, rupa]);
    // kind of relation: dīkṣā by default, kept when the record moves
    let kind = |c: &Connection, id: i64| crate::search::list_persons(c).unwrap().into_iter().find(|p| p.id == id).unwrap().tree.unwrap().kind;
    assert_eq!(kind(&conn, rupa), "diksa");
    set_tree_kind(&conn, rupa, "associate").unwrap();
    assert!(set_tree_kind(&conn, rupa, "otro").is_err());
    move_person(&mut conn, rupa, Some(TreePlace { parent: Some(cai), before: None })).unwrap();
    assert_eq!(kind(&conn, rupa), "associate");
    set_tree_kind(&conn, rupa, "diksa").unwrap();
    move_person(&mut conn, x, Some(TreePlace { parent: Some(jiva), before: None })).unwrap();
    assert!(move_person(&mut conn, rupa, Some(TreePlace { parent: Some(x), before: None })).is_err());
    // taking Rupa out: his disciples take his place
    move_person(&mut conn, rupa, None).unwrap();
    assert_eq!(kids(&conn, Some(cai)), vec![sanatana, jiva]);
    assert_eq!(kids(&conn, Some(jiva)), vec![x]);
    // merging Jiva (in the tree) into Rupa (not in it): Rupa takes his place
    merge_persons(&mut conn, rupa, &[jiva]).unwrap();
    assert_eq!(kids(&conn, Some(cai)), vec![sanatana, rupa]);
    assert_eq!(kids(&conn, Some(rupa)), vec![x]);
    // merging a guru into his disciple: no loops
    merge_persons(&mut conn, x, &[rupa]).unwrap();
    assert_eq!(kids(&conn, Some(cai)), vec![sanatana, x]);
    delete_person(&mut conn, cai).unwrap();
    assert_eq!(kids(&conn, None), vec![sanatana, x]);
}

#[test]
fn more_gurus() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let tx = conn.transaction().unwrap();
    let [kesava, prabhupada, vamana, narayana, twin] =
        ["Kesava Maharaja", "Prabhupada", "Vamana Maharaja", "Narayana Maharaja", "Svami Prabhupada"].map(|n| create_person(&tx, n).unwrap());
    tx.commit().unwrap();
    for id in [kesava, prabhupada] {
        move_person(&mut conn, id, Some(TreePlace { parent: None, before: None })).unwrap();
    }
    move_person(&mut conn, narayana, Some(TreePlace { parent: Some(kesava), before: None })).unwrap();
    let links = |c: &Connection, id: i64| -> Vec<(i64, String)> {
        let list = crate::search::list_persons(c).unwrap();
        list.into_iter().find(|p| p.id == id).unwrap().links.into_iter().map(|l| (l.guru, l.kind)).collect()
    };
    // his guru in the tree is not repeated; the list replaces the one there was
    let s = |k: &str| k.to_string();
    set_links(&mut conn, narayana, &[(kesava, s("siksa")), (twin, s("siksa")), (vamana, s("associate"))]).unwrap();
    assert_eq!(links(&conn, narayana), vec![(twin, s("siksa")), (vamana, s("associate"))]);
    assert!(set_links(&mut conn, narayana, &[(twin, s("otro"))]).is_err());
    // merging the twin into Prabhupada: the link passes to Prabhupada
    merge_persons(&mut conn, prabhupada, &[twin]).unwrap();
    assert_eq!(links(&conn, narayana), vec![(prabhupada, s("siksa")), (vamana, s("associate"))]);
    // a deleted guru leaves no line behind
    delete_person(&mut conn, vamana).unwrap();
    assert_eq!(links(&conn, narayana), vec![(prabhupada, s("siksa"))]);
}

#[test]
fn group_note_disputed_family() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let tx = conn.transaction().unwrap();
    let [isvara, cai, nitai, virabhadra, madhava] =
        ["Īśvara Purī", "Caitanya", "Nityānanda", "Vīrabhadra", "Mādhava"].map(|n| create_person(&tx, n).unwrap());
    tx.commit().unwrap();
    move_person(&mut conn, isvara, Some(TreePlace { parent: None, before: None })).unwrap();
    move_person(&mut conn, madhava, Some(TreePlace { parent: None, before: None })).unwrap();
    move_person(&mut conn, cai, Some(TreePlace { parent: Some(isvara), before: None })).unwrap();
    move_person(&mut conn, nitai, Some(TreePlace { parent: Some(madhava), before: None })).unwrap();
    move_person(&mut conn, virabhadra, Some(TreePlace { parent: Some(nitai), before: None })).unwrap();
    let get = |c: &Connection, id: i64| crate::search::list_persons(c).unwrap().into_iter().find(|p| p.id == id).unwrap();
    let s = |k: &str| k.to_string();
    // the group and the word on the line to its guru
    assert_eq!(set_tree_group(&conn, &[cai, nitai], "Pañca-tattva").unwrap(), 2);
    set_line_info(&conn, cai, None, "Gayā 1508", false).unwrap();
    set_line_info(&conn, nitai, None, "according to the Gauḍīya Maṭha", true).unwrap();
    let t = get(&conn, cai).tree.unwrap();
    assert_eq!((t.group.as_str(), t.note.as_str(), t.disputed), ("Pañca-tattva", "Gayā 1508", false));
    // family lines: apart from the gurus, never written as guru
    set_links(&mut conn, virabhadra, &[(cai, "siksa".into())]).unwrap();
    set_line_info(&conn, virabhadra, Some(cai), "", true).unwrap();
    set_family(&mut conn, virabhadra, &[(madhava, "grandson".into())]).unwrap();
    assert!(set_tree_kind(&conn, virabhadra, "family").is_err());
    assert!(set_links(&mut conn, virabhadra, &[(madhava, "family".into())]).is_err());
    let lines = |c: &Connection| {
        let mut v = get(c, virabhadra).links.iter().map(|x| (x.guru, x.kind.clone(), x.note.clone(), x.disputed)).collect::<Vec<_>>();
        v.sort();
        v
    };
    assert_eq!(lines(&conn), vec![(cai, s("siksa"), s(""), true), (madhava, s("family"), s("grandson"), false)]);
    // the gurus written again (from its record): the relatives and the words stay
    set_links(&mut conn, virabhadra, &[(cai, "siksa".into())]).unwrap();
    assert_eq!(lines(&conn), vec![(cai, s("siksa"), s(""), true), (madhava, s("family"), s("grandson"), false)]);
    set_family(&mut conn, virabhadra, &[]).unwrap();
    assert_eq!(lines(&conn), vec![(cai, s("siksa"), s(""), true)]);
    assert_eq!(relate(&mut conn, virabhadra, madhava, "family", None).unwrap(), 0);
    // moved under another guru: the word of the old line goes; the group stays
    move_person(&mut conn, nitai, Some(TreePlace { parent: Some(isvara), before: None })).unwrap();
    let t = get(&conn, nitai).tree.unwrap();
    assert_eq!((t.group.as_str(), t.note.as_str(), t.disputed), ("Pañca-tattva", "", false));
    // reordered under the same guru: the word stays
    move_person(&mut conn, cai, Some(TreePlace { parent: Some(isvara), before: Some(nitai) })).unwrap();
    assert_eq!(get(&conn, cai).tree.unwrap().note, "Gayā 1508");
}

#[test]
fn versions() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = new_person(&mut conn, &PersonFields { name: "Jiva Gosvami".into(), ..Default::default() }).unwrap();
    let d = create_doc(&mut conn, Some(p), "Jiva", "c").unwrap();
    save_section(&mut conn, d, 0, "first text").unwrap();
    // a second save right after keeps no new version (same sitting)
    save_section(&mut conn, d, 0, "second text").unwrap();
    let v = list_versions(&conn, "doc", d).unwrap();
    assert_eq!(v.len(), 1, "only the state before the sitting");
    assert!(v[0].data.contains("\"text\":\"\""), "the empty new text");
    // older than the gap: the next save keeps a version again
    conn.execute("UPDATE history SET saved = datetime('now', 'localtime', '-1 hour')", []).unwrap();
    save_section(&mut conn, d, 0, "third text").unwrap();
    let v = list_versions(&conn, "doc", d).unwrap();
    assert_eq!(v.len(), 2);
    assert!(v[0].data.contains("second text"));
    restore_version(&mut conn, v[0].id).unwrap();
    let body = crate::search::full_text(&conn, d).unwrap();
    assert!(body.contains("second text"), "{body}");
    // going back is itself undoable
    assert!(list_versions(&conn, "doc", d).unwrap()[0].data.contains("third text"));

    let mut f = get_fields(&conn, p).unwrap();
    f.guru = "Rupa Gosvami".into();
    update_person(&mut conn, p, &f).unwrap();
    let v = list_versions(&conn, "person", p).unwrap();
    assert_eq!(v.len(), 1);
    restore_version(&mut conn, v[0].id).unwrap();
    assert_eq!(get_fields(&conn, p).unwrap().guru, "");

    trash_doc(&mut conn, d).unwrap();
    let last = list_versions(&conn, "doc", d).unwrap()[0].id;
    assert!(restore_version(&mut conn, last).is_err(), "in the bin");
    purge_docs(&mut conn, &[d]).unwrap();
    assert!(list_versions(&conn, "doc", d).unwrap().is_empty(), "deleted for good with the text");
    delete_person(&mut conn, p).unwrap();
    assert!(!list_versions(&conn, "person", p).unwrap().is_empty(), "in the bin they are still there");
    purge_persons(&mut conn, &[p]).unwrap();
    assert!(list_versions(&conn, "person", p).unwrap().is_empty());

    // emptying them all
    let d2 = create_doc(&mut conn, None, "Otro", "c").unwrap();
    save_section(&mut conn, d2, 0, "uno").unwrap();
    assert!(versions_size(&conn).unwrap().0 > 0);
    clear_versions(&conn).unwrap();
    shrink(&conn, |last| last()).unwrap();
    assert_eq!(versions_size(&conn).unwrap(), (0, 0));
    assert!(crate::search::full_text(&conn, d2).unwrap().contains("uno"), "the text stays");
}

#[test]
fn trash_a_folder() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let a = create_doc(&mut conn, None, "A", "Bhajans").unwrap();
    let b = create_doc(&mut conn, None, "B", "Bhajans").unwrap();
    let c = create_doc(&mut conn, None, "C", "Bhajans 2").unwrap();
    conn.execute("UPDATE docs SET dir = 'Bhajans/Sub' WHERE id = ?1", [b]).unwrap();
    assert_eq!(trash_folder(&mut conn, "Bhajans").unwrap(), 2);
    let live: Vec<i64> = crate::search::list_docs(&conn).unwrap().into_iter().map(|d| d.id).collect();
    assert_eq!(live, vec![c], "only the other collection stays (not a mere prefix)");
    restore_doc(&mut conn, a).unwrap();
    assert_eq!(crate::search::list_docs(&conn).unwrap().len(), 2, "back from the bin");
}

#[test]
fn keys() {
    assert_eq!(person_key("Abhirama Thakura"), person_key("Abhirama Thakur"));
    assert_eq!(person_key("Sri Jiva Goswami"), person_key("Jiva Gosvami"));
    assert_eq!(person_key("Lochana dasa"), person_key("Locana Das"));
    assert_ne!(person_key("Rupa Gosvami"), person_key("Rupa"));
}

#[test]
fn photos() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let tx = conn.transaction().unwrap();
    let a = create_person(&tx, "Rupa Gosvami").unwrap();
    let b = create_person(&tx, "Sri Rupa").unwrap();
    tx.commit().unwrap();
    let dir = std::env::temp_dir().join(format!("bio-photo-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let img = dir.join("rupa.PNG");
    std::fs::write(&img, b"\x89PNG fake").unwrap();
    assert!(read_photo(&dir.join("rupa.txt")).is_err(), "not an image");
    set_person_photo(&conn, b, read_photo(&img).unwrap()).unwrap();
    assert_eq!(crate::search::get_photo(&conn, b).unwrap().unwrap().0, "image/png");
    // merging moves the picture to a record that has none
    merge_persons(&mut conn, a, &[b]).unwrap();
    assert!(crate::search::get_photo(&conn, a).unwrap().is_some());
    assert!(crate::search::get_person(&conn, a).unwrap().has_photo);
    remove_person_photo(&conn, a).unwrap();
    assert!(crate::search::get_photo(&conn, a).unwrap().is_none());
    set_person_photo(&conn, a, read_photo(&img).unwrap()).unwrap();
    // gallery: a picture becomes the main one, the old main one goes to the gallery
    add_person_images(&mut conn, a, &[img.to_string_lossy().to_string()]).unwrap();
    let person = crate::search::get_person(&conn, a).unwrap();
    assert_eq!(person.images.len(), 1);
    image_as_photo(&mut conn, person.images[0]).unwrap();
    assert_eq!(crate::search::get_person(&conn, a).unwrap().images.len(), 1, "the previous one");
    // labels
    let mut f = get_fields(&conn, a).unwrap();
    f.tags = "Vrndavana, Gosvami, vrndavana".into();
    update_person(&mut conn, a, &f).unwrap();
    assert_eq!(get_fields(&conn, a).unwrap().tags, "Gosvami, Vrndavana", "no repeats, in order");
    assert_eq!(list_tags(&conn).unwrap().len(), 2);
    assert_eq!(crate::search::search_persons(&conn, "gosvami").unwrap(), vec![a], "labels are searched");
    delete_person(&mut conn, a).unwrap();
    purge_persons(&mut conn, &[a]).unwrap();
    for t in ["person_photos", "person_images", "person_tags"] {
        let n: i64 = conn.query_row(&format!("SELECT COUNT(*) FROM {t}"), [], |r| r.get(0)).unwrap();
        assert_eq!(n, 0, "{t} deleted with the record");
    }
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn undoing_a_merge_keeps_notes_groups_and_folder() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let new = |c: &mut Connection, name: &str| new_person(c, &PersonFields { name: name.into(), ..Default::default() }).unwrap();
    let guru = new(&mut conn, "Guru");
    let stays = new(&mut conn, "Nārāyaṇa");
    let goes = new(&mut conn, "Nārāyaṇa Paṇḍita");
    let father = new(&mut conn, "Padre");
    let disciple = new(&mut conn, "Discípulo");
    for (p, up) in [(guru, None), (goes, Some(guru)), (disciple, Some(goes))] {
        move_person(&mut conn, p, Some(TreePlace { parent: up, before: None })).unwrap();
    }
    set_tree_group(&conn, &[goes], "Sus hijos").unwrap();
    set_line_info(&conn, goes, None, "Gayā 1508", true).unwrap();
    set_family(&mut conn, goes, &[(father, "hijo".into())]).unwrap();
    crate::library::put_folder(&conn, goes, Some("O:\\Libros")).unwrap();
    let all = |c: &Connection| -> Vec<String> {
        let mut out: Vec<String> = c
            .prepare("SELECT person_id || '|' || COALESCE(parent_id, '') || '|' || kind || '|' || grp || '|' || note || '|' || disputed FROM person_tree ORDER BY 1")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .map(|x| x.unwrap())
            .collect();
        out.extend(
            c.prepare("SELECT person_id || '>' || guru_id || '|' || kind || '|' || note || '|' || disputed FROM person_links ORDER BY 1")
                .unwrap()
                .query_map([], |r| r.get::<_, String>(0))
                .unwrap()
                .map(|x| x.unwrap()),
        );
        out.extend(crate::library::all_folders(c).unwrap().into_iter().map(|(id, f)| format!("{id} {f}")));
        out
    };
    let before = all(&conn);
    assert!(before.iter().any(|x| x.contains("Sus hijos|Gayā 1508|1")) && before.iter().any(|x| x.contains("|family|hijo|0")), "{before:?}");
    merge_persons(&mut conn, stays, &[goes]).unwrap();
    assert_eq!(crate::library::all_folders(&conn).unwrap(), [(stays, "O:\\Libros".to_string())], "the library goes to the one that stays");
    let undo = list_merges(&conn, stays).unwrap()[0].id;
    undo_merge(&mut conn, undo).unwrap();
    assert_eq!(all(&conn), before);
}

#[test]
fn a_number_is_never_used_twice() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let new = |c: &mut Connection, name: &str| new_person(c, &PersonFields { name: name.into(), ..Default::default() }).unwrap();
    let (a, b) = (new(&mut conn, "Uno"), new(&mut conn, "Dos"));
    crate::library::put_folder(&conn, b, Some("O:\\Libros")).unwrap();
    delete_person(&mut conn, b).unwrap();
    assert_eq!(crate::library::folder_of(&conn, b).unwrap(), None);
    let c = new(&mut conn, "Tres");
    assert_eq!(c, b + 1);
    merge_persons(&mut conn, a, &[c]).unwrap();
    assert_eq!(new(&mut conn, "Cuatro"), c + 1);
    let undo = list_merges(&conn, a).unwrap()[0].id;
    undo_merge(&mut conn, undo).unwrap(); // nobody has taken its number
    let d = create_doc(&mut conn, None, "Texto", "").unwrap();
    trash_doc(&mut conn, d).unwrap();
    purge_docs(&mut conn, &[d]).unwrap();
    assert_eq!(create_doc(&mut conn, None, "Otro", "").unwrap(), d + 1);
}

#[test]
fn a_huge_photo_is_made_smaller() {
    // noise: a PNG of it takes a lot
    let mut x = 7u32;
    let img = image::RgbImage::from_fn(1500, 2400, |_, _| {
        x = x.wrapping_mul(1664525).wrapping_add(1013904223);
        image::Rgb([(x >> 24) as u8 / 2, (x >> 16) as u8 / 4, 90])
    });
    let png = |img: &image::DynamicImage| {
        let mut out = std::io::Cursor::new(Vec::new());
        img.write_to(&mut out, image::ImageFormat::Png).unwrap();
        out.into_inner()
    };
    let big = png(&image::DynamicImage::ImageRgb8(img.clone()));
    assert!(big.len() > BIG_PHOTO);
    let (mime, small) = fit_photo("image/png", big.clone());
    assert_eq!(mime, "image/jpeg");
    let got = image::load_from_memory(&small).unwrap();
    assert_eq!((got.width(), got.height()), (1125, 1800));
    // one that is not big, one with see-through parts and one that cannot be read stay as they are
    let little = png(&image::DynamicImage::ImageRgb8(image::RgbImage::new(20, 20)));
    assert_eq!(fit_photo("image/png", little.clone()), ("image/png".to_string(), little));
    let mut clear = image::DynamicImage::ImageRgb8(img).to_rgba8();
    clear.get_pixel_mut(3, 3).0[3] = 0;
    let clear = png(&image::DynamicImage::ImageRgba8(clear));
    assert_eq!(fit_photo("image/png", clear.clone()).1.len(), clear.len());
    assert_eq!(fit_photo("image/webp", vec![1; BIG_PHOTO + 1]).1.len(), BIG_PHOTO + 1);

    // «Ocupar menos espacio» does it with those already there
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = new_person(&mut conn, &PersonFields { name: "Uno".into(), ..Default::default() }).unwrap();
    conn.execute("INSERT INTO person_photos(person_id, mime, data) VALUES(?1, 'image/png', ?2)", params![p, big]).unwrap();
    let done = slim_library(&mut conn, Slim { covers: true, pdf_text: false, originals: false }, |_, _| {}).unwrap();
    assert_eq!(done.covers, 1);
    let (mime, n): (String, i64) = conn.query_row("SELECT mime, length(data) FROM person_photos", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
    assert!(mime == "image/jpeg" && (n as usize) == small.len());
}

#[test]
fn edit_and_merge() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let tx = conn.transaction().unwrap();
    let a = create_person(&tx, "Jiva Gosvami").unwrap();
    let b = create_person(&tx, "Sri Jiva").unwrap();
    tx.commit().unwrap();
    let d = create_doc(&mut conn, Some(b), "Jiva - v.1", "Calibre").unwrap();
    save_section(&mut conn, d, 0, "Śrī Jīva Gosvāmī wrote the Ṣaṭ-sandarbha.").unwrap();
    let n: i64 = conn
        .query_row("SELECT COUNT(*) FROM sections_fts WHERE sections_fts MATCH 'sandarbha'", [], |r| r.get(0))
        .unwrap();
    assert_eq!(n, 1);

    merge_persons(&mut conn, a, &[b]).unwrap();
    let (pid, aka): (i64, String) = conn
        .query_row("SELECT d.person_id, p.aka FROM docs d JOIN persons p ON p.id = d.person_id", [], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })
        .unwrap();
    assert_eq!((pid, aka.as_str()), (a, "Sri Jiva"));
    assert_eq!(find_person(&conn, &person_key("Jiva")).unwrap(), Some(a), "found by alternative name");

    trash_doc(&mut conn, d).unwrap();
    let n: i64 = conn.query_row("SELECT COUNT(*) FROM docs_fts WHERE docs_fts MATCH 'jiva'", [], |r| r.get(0)).unwrap();
    assert_eq!(n, 0);
    restore_doc(&mut conn, d).unwrap();
    trash_doc(&mut conn, d).unwrap();
    purge_docs(&mut conn, &[d]).unwrap();
    let n: i64 = conn.query_row("SELECT COUNT(*) FROM sections", [], |r| r.get(0)).unwrap();
    assert_eq!(n, 0);
}

/// The parts of a text, written as they are: (heading, text).
fn put_parts(conn: &Connection, doc: i64, parts: &[(&str, &str)]) {
    let all: Vec<Section> = parts.iter().map(|(h, t)| Section { heading: Some(h.to_string()), text: t.to_string() }).collect();
    write_sections(conn, doc, &all).unwrap();
}

#[test]
fn a_deleted_record_comes_back_whole() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str| new_person(c, &PersonFields { name: name.into(), tags: "Gosvāmī, Vraja".into(), ..Default::default() }).unwrap();
    let (guru, me, d1, d2, d3, other) =
        (p(&mut conn, "Guru"), p(&mut conn, "Yo"), p(&mut conn, "Uno"), p(&mut conn, "Dos"), p(&mut conn, "Tres"), p(&mut conn, "Otro"));
    let last = p(&mut conn, "Último");
    let put = |c: &mut Connection, id: i64, parent: Option<i64>| move_person(c, id, Some(TreePlace { parent, before: None })).unwrap();
    for (id, parent) in [(guru, None), (other, Some(guru)), (me, Some(guru)), (last, Some(guru)), (d1, Some(me)), (d2, Some(me)), (d3, Some(me))] {
        put(&mut conn, id, parent);
    }
    set_tree_kind(&conn, me, "siksa").unwrap();
    set_tree_group(&conn, &[me], "Pañca-tattva").unwrap();
    set_line_info(&conn, me, None, "Gayā 1508", true).unwrap();
    set_links(&mut conn, me, &[(other, "vesa".into())]).unwrap();
    set_links(&mut conn, last, &[(me, "siksa".into())]).unwrap();
    let mine = create_doc(&mut conn, Some(me), "Vida", "Mis textos").unwrap();
    let given = create_doc(&mut conn, Some(me), "Carta", "Mis textos").unwrap();
    conn.execute("INSERT INTO person_photos(person_id, mime, data) VALUES(?1, 'image/png', x'01')", [me]).unwrap();
    conn.execute("INSERT INTO person_images(person_id, name, mime, data) VALUES(?1, 'a', 'image/png', x'02')", [me]).unwrap();
    let place = crate::places::save(
        &mut conn,
        None,
        &crate::places::PlaceFields {
            name: "Vṛndāvana".into(),
            people: vec![crate::places::PlacePerson { person_id: me, role: "samadhi".into() }],
            ..Default::default()
        },
    )
    .unwrap();
    crate::library::put_folder(&conn, me, Some("X:/Yo")).unwrap();
    let before = PersonFields { notes: "Nota".into(), ..get_fields(&conn, me).unwrap() };
    update_person(&mut conn, me, &before).unwrap();

    delete_person(&mut conn, me).unwrap();
    assert!(delete_person(&mut conn, me).is_err(), "it is not there any more");
    assert_eq!(tree_children(&conn, Some(guru)).unwrap(), [other, d1, d2, d3, last], "its disciples go up to its guru");
    assert!(find_person(&conn, &person_key("Yo")).unwrap().is_none());
    let bin = list_gone(&conn).unwrap();
    assert!(bin.len() == 1 && bin[0].id == me && bin[0].name == "Yo");
    // clearing the earlier versions does not empty the bin
    clear_versions(&conn).unwrap();
    assert_eq!(list_gone(&conn).unwrap().len(), 1);
    // meanwhile: a text goes to somebody else, a disciple to another place, and there is a new record
    conn.execute("UPDATE docs SET person_id = ?1 WHERE id = ?2", [other, given]).unwrap();
    put(&mut conn, d2, Some(other));
    assert!(p(&mut conn, "Nuevo") > last, "its number is not given to another one");

    restore_person(&mut conn, me).unwrap();
    assert!(get_fields(&conn, me).unwrap().same_as(&before));
    assert_eq!(tree_children(&conn, Some(guru)).unwrap(), [other, me, last]);
    assert_eq!(tree_children(&conn, Some(me)).unwrap(), [d1, d3]);
    assert_eq!(tree_parent(&conn, d2).unwrap(), Some(Some(other)));
    let line: (String, String, String, bool) = conn
        .query_row("SELECT kind, grp, note, disputed FROM person_tree WHERE person_id = ?1", [me], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))
        .unwrap();
    assert_eq!(line, ("siksa".into(), "Pañca-tattva".into(), "Gayā 1508".into(), true));
    let links: i64 = conn.query_row("SELECT COUNT(*) FROM person_links WHERE person_id = ?1 OR guru_id = ?1", [me], |r| r.get(0)).unwrap();
    assert_eq!(links, 2);
    let of = |d: i64| conn.query_row("SELECT person_id FROM docs WHERE id = ?1", [d], |r| r.get::<_, Option<i64>>(0)).unwrap();
    assert_eq!((of(mine), of(given)), (Some(me), Some(other)));
    assert_eq!(crate::places::links_of(&conn, me).unwrap(), [(place, "samadhi".to_string())]);
    assert_eq!(crate::library::folder_of(&conn, me).unwrap().as_deref(), Some("X:/Yo"));
    let person = crate::search::get_person(&conn, me).unwrap();
    assert!(person.has_photo && person.images.len() == 1);
    assert_eq!(crate::search::search_persons(&conn, "yo").unwrap(), [me], "it is found again");
    assert!(list_gone(&conn).unwrap().is_empty() && restore_person(&mut conn, me).is_err());

    // emptying the bin: nothing of it is left, and a living record is never touched
    purge_persons(&mut conn, &[me]).unwrap();
    assert!(crate::search::get_person(&conn, me).unwrap().has_photo);
    delete_person(&mut conn, me).unwrap();
    purge_persons(&mut conn, &[me]).unwrap();
    for (t, col) in [("person_photos", "person_id"), ("person_images", "person_id"), ("history", "target")] {
        let n: i64 = conn.query_row(&format!("SELECT COUNT(*) FROM {t} WHERE {col} = ?1 AND ?1 = ?1"), [me], |r| r.get(0)).unwrap();
        assert_eq!(n, 0, "{t}");
    }
}

#[test]
fn a_deleted_line_comes_back_in_any_order() {
    // grandfather → father → son: both deleted, the son comes back first
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let p = |c: &mut Connection, name: &str| new_person(c, &PersonFields { name: name.into(), ..Default::default() }).unwrap();
    let (a, b, c) = (p(&mut conn, "A"), p(&mut conn, "B"), p(&mut conn, "C"));
    for (id, parent) in [(a, None), (b, Some(a)), (c, Some(b))] {
        move_person(&mut conn, id, Some(TreePlace { parent, before: None })).unwrap();
    }
    delete_person(&mut conn, c).unwrap();
    delete_person(&mut conn, b).unwrap();
    restore_person(&mut conn, c).unwrap();
    assert_eq!(tree_parent(&conn, c).unwrap(), Some(Some(a)), "under the nearest guru there is");
    restore_person(&mut conn, b).unwrap();
    assert_eq!(tree_parent(&conn, b).unwrap(), Some(Some(a)));
}

#[test]
fn a_change_made_meanwhile_is_not_overwritten() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let id = new_person(&mut conn, &PersonFields { name: "Rūpa".into(), tags: "b, a".into(), ..Default::default() }).unwrap();
    let opened = PersonFields { tags: "a, b".into(), ..get_fields(&conn, id).unwrap() };
    // nobody has touched it: saved (the order of the labels does not count)
    edit_person(&mut conn, id, &PersonFields { place: "Vṛndāvana".into(), ..opened.clone() }, &Base::Was(opened.clone())).unwrap();
    // the form still open has the old one in front
    let late = PersonFields { notes: "Mía".into(), ..opened.clone() };
    assert_eq!(edit_person(&mut conn, id, &late, &Base::Was(opened)).unwrap_err(), STALE);
    assert_eq!(get_fields(&conn, id).unwrap().place, "Vṛndāvana");
    // told, and saved all the same: the other one is an earlier version
    edit_person(&mut conn, id, &late, &Base::Over).unwrap();
    assert_eq!(get_fields(&conn, id).unwrap().notes, "Mía");
    assert!(list_versions(&conn, "person", id).unwrap()[0].data.contains("Vṛndāvana"));

    let doc = create_doc(&mut conn, Some(id), "Vida", "Mis textos").unwrap();
    put_parts(&conn, doc, &[("Uno", "primero\n"), ("Dos", "segundo\n")]);
    let part = |c: &Connection, n: i64| c.query_row("SELECT text FROM sections WHERE doc_id = ?1 AND ordinal = ?2", [doc, n], |r| r.get::<_, String>(0)).unwrap();
    let (one, two) = (part(&conn, 0), part(&conn, 1));
    let meta = |title: &str| DocMeta { title: title.into(), date: String::new(), collection: "Mis textos".into(), person_id: Some(id) };
    // a title that is no good: the text is not saved either
    assert!(save_text(&mut conn, doc, Some((1, "otro")), &Base::Was(two.clone()), Some(&meta(" "))).is_err());
    assert_eq!(part(&conn, 1), two);
    // the first part has gone: the second is now the first, and it is the one saved
    save_section(&mut conn, doc, 0, "").unwrap();
    save_text(&mut conn, doc, Some((1, "segundo, mejor\n")), &Base::Was(two.clone()), Some(&meta("Su vida"))).unwrap();
    assert!(part(&conn, 0).contains("mejor"));
    assert_eq!(conn.query_row("SELECT title FROM docs WHERE id = ?1", [doc], |r| r.get::<_, String>(0)).unwrap(), "Su vida");
    // that part is not there any more
    assert_eq!(save_text(&mut conn, doc, Some((0, "x")), &Base::Was(one), None).unwrap_err(), STALE);
}

#[test]
fn bookmarks_follow_their_part() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let doc = create_doc(&mut conn, None, "Libro", "Mis textos").unwrap();
    put_parts(&conn, doc, &[("Uno", "primero"), ("Dos", "segundo"), ("Tres", "tercero"), ("Cuatro", "cuarto")]);
    for n in 0..4 {
        crate::search::add_bookmark(&conn, doc, n, &n.to_string(), &Default::default()).unwrap();
    }
    let on = |c: &Connection| -> Vec<String> {
        c.prepare("SELECT s.heading FROM bookmarks b JOIN sections s ON s.doc_id = b.doc_id AND s.ordinal = b.ordinal ORDER BY b.note")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .map(|x| x.unwrap())
            .collect()
    };
    let all = ["Uno", "Dos", "Tres", "Cuatro"];
    assert_eq!(on(&conn), all);
    // a new part before them: they move one place
    put_parts(&conn, doc, &[("Cero", "nuevo"), ("Uno", "primero"), ("Dos", "segundo"), ("Tres", "tercero"), ("Cuatro", "cuarto")]);
    assert_eq!(on(&conn), all);
    // a part written again keeps its bookmark; so do the others
    save_section(&mut conn, doc, 2, "escrito de nuevo\n").unwrap();
    assert_eq!(on(&conn), all);
    // a part deleted: its bookmark stays near, the rest on theirs
    save_section(&mut conn, doc, 1, "").unwrap();
    assert_eq!(on(&conn)[1..], all[1..]);
    // all in one
    put_parts(&conn, doc, &[("Todo", "todo")]);
    assert_eq!(on(&conn), ["Todo"; 4]);
}

/// A picture as JPEG, painted point by point.
fn painted(w: u32, h: u32, f: impl Fn(u32, u32) -> [u8; 3]) -> Vec<u8> {
    let img = image::RgbImage::from_fn(w, h, |x, y| image::Rgb(f(x, y)));
    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 90).encode_image(&img).unwrap();
    out
}

#[test]
fn a_page_of_writing_is_not_a_portrait() {
    // lines of dark marks on white paper
    let page = painted(600, 850, |x, y| if y > 60 && y % 30 < 12 && x > 60 && x < 540 && x % 9 < 4 { [20; 3] } else { [250; 3] });
    // a drawing on white, a photo
    let drawing = painted(600, 850, |x, y| if (x as i32 - 300).pow(2) + (y as i32 - 420).pow(2) < 180 * 180 { [90, 60, 40] } else { [250; 3] });
    let photo = painted(600, 850, |x, y| [(x / 3) as u8, (y / 4) as u8, 120]);
    assert!(looks_like_page(&page));
    assert!(!looks_like_page(&drawing) && !looks_like_page(&photo) && !looks_like_page(b"not a picture"));

    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let (a, b) = (create_person(&conn, "Uno").unwrap(), create_person(&conn, "Dos").unwrap());
    set_person_photo(&conn, a, ("image/jpeg".into(), page)).unwrap();
    set_person_photo(&conn, b, ("image/jpeg".into(), photo)).unwrap();
    assert_eq!(pages_to_gallery(&mut conn).unwrap(), 1);
    // nothing is lost: it is with its other pictures
    let (one, two) = (crate::search::get_person(&conn, a).unwrap(), crate::search::get_person(&conn, b).unwrap());
    assert!(!one.has_photo && one.images.len() == 1);
    assert!(two.has_photo && two.images.is_empty());
    assert_eq!(pages_to_gallery(&mut conn).unwrap(), 0);
}

#[test]
fn chapters_are_kept_until_the_text_changes() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    let doc = create_doc(&mut conn, None, "Libro", "Mis textos").unwrap();
    assert_eq!(crate::search::get_chapters(&conn, doc).unwrap(), None);
    crate::search::set_chapters(&conn, doc, "[1]").unwrap();
    crate::search::set_chapters(&conn, doc, "[1,2]").unwrap();
    assert_eq!(crate::search::get_chapters(&conn, doc).unwrap().as_deref(), Some("[1,2]"));
    conn.execute("UPDATE docs SET modified = '2030-01-01' WHERE id = ?1", [doc]).unwrap();
    assert_eq!(crate::search::get_chapters(&conn, doc).unwrap(), None);
}

/// Which photos of a real library are taken for pages (cargo test pages_real -- --ignored --nocapture, BIO_DB=<copy>):
/// they are written in the folder «pages» next to it, to look at them. The copy is not changed.
#[test]
#[ignore]
fn pages_real() {
    let path = std::path::PathBuf::from(std::env::var("BIO_DB").unwrap());
    let conn = Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    let out = path.with_file_name("pages");
    std::fs::create_dir_all(&out).unwrap();
    let t = std::time::Instant::now();
    let mut st = conn.prepare("SELECT ph.person_id, p.name, ph.data FROM person_photos ph JOIN persons p ON p.id = ph.person_id").unwrap();
    let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, Vec<u8>>(2)?))).unwrap();
    let (mut n, mut pages) = (0, 0);
    for (id, name, data) in rows.map(|r| r.unwrap()) {
        n += 1;
        let page = looks_like_page(&data);
        pages += usize::from(page);
        if page {
            println!("{id} {name}");
        }
        if let Ok(img) = image::load_from_memory(&data) {
            img.thumbnail(110, 150).to_rgb8().save(out.join(format!("{}-{id}.jpg", if page { "page" } else { "photo" }))).unwrap();
        }
    }
    println!("{pages} of {n} in {:?}", t.elapsed());
}

#[test]
fn a_book_goes_to_another_library_and_out_of_the_song_books() {
    let mut conn = Connection::open_in_memory().unwrap();
    crate::db::init(&conn).unwrap();
    conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind, tags) VALUES (1, 'Libros', 'Libros/Varios autores', 'Padavali', 'padavali', 'md', 'original')", []).unwrap();
    conn.execute("INSERT INTO docs(id, collection, dir, title, stem, kind) VALUES (2, 'Fichas', 'Fichas', 'Rūpa', 'rūpa', 'md')", []).unwrap();
    let now = |c: &Connection| {
        let d = crate::search::list_docs(c).unwrap().into_iter().find(|d| d.id == 1).unwrap();
        let (tags, collection): (String, String) = c.query_row("SELECT tags, collection FROM docs WHERE id = 1", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        (d.dir, d.songs, tags, collection)
    };
    assert_eq!(now(&conn), ("Libros/Varios autores".into(), None, "original".into(), "Libros".into()));
    place_book(&mut conn, 1, "Libros/Śrīla Rūpa Gosvāmī", Some(false)).unwrap();
    assert_eq!(now(&conn), ("Libros/Śrīla Rūpa Gosvāmī".into(), Some(false), "original,no-cancionero".into(), "Libros".into()));
    // among them again: only one of the two labels stays
    place_book(&mut conn, 1, "Libros/Śrīla Rūpa Gosvāmī", Some(true)).unwrap();
    assert_eq!(now(&conn).1, Some(true));
    // and undone, it is as it was
    place_book(&mut conn, 1, "Libros/Varios autores", None).unwrap();
    assert_eq!(now(&conn), ("Libros/Varios autores".into(), None, "original".into(), "Libros".into()));
    // out of the books, nothing goes in or out
    assert!(place_book(&mut conn, 1, "Fichas", None).is_err() && place_book(&mut conn, 1, "Libros/ ", None).is_err());
    assert!(place_book(&mut conn, 2, "Libros/Varios autores", None).is_err());
}
