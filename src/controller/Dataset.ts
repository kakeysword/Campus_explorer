/**
 * Represents a dataset object that has an id name, the content of the dataset, and the
 * kind which is either Sections or Rooms
 */
export default class Dataset {
	public id: string;
	public content: string;
	public kind: any;

	public constructor(id: string, content: any, kind: any) {
		this.id = id;
		this.content = content;
		this.kind = kind;
	}

	public getter(): Dataset {
		return this;
	}
}
